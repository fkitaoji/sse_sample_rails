class Api::V1::EventsController < ApplicationController
  include ActionController::Live

  HEARTBEAT_INTERVAL = 3 # seconds

  # GET /api/v1/rooms/:room_id/events?user_id=123
  #
  # SSE connection lifecycle:
  #   1. Set streaming headers
  #   2. Record room entry → publish "joined" to Redis
  #   3. Send current member list directly to this client
  #   4. Start heartbeat thread (detects disconnect when no messages arrive)
  #   5. Open a DEDICATED Redis connection and subscribe (blocks this thread)
  #   6. Forward every Redis message to the browser via SSE
  #   7. On disconnect: ensure block cleans up and publishes "left"
  def index
    room = Room.find(params[:room_id])
    user = User.find(params[:user_id])

    # Step 1: SSE response headers
    response.headers["Content-Type"]      = "text/event-stream"
    response.headers["Cache-Control"]     = "no-cache"
    response.headers["X-Accel-Buffering"] = "no"

    sse = ActionController::Live::SSE.new(response.stream, retry: 3000)

    subscriber = nil
    heartbeat_thread = nil

    begin
      # Step 2: Record entry and notify other members
      RoomMembership.find_or_create_by!(user: user, room: room)
      SseBroadcaster.publish(
        room_id: room.id,
        event_type: "joined",
        data: { user: { id: user.id, name: user.name } }
      )

      # Step 3: Send current member list to the newly connected client
      members = room.members.map { |m| { id: m.id, name: m.name } }
      sse.write(members, event: "members")

      # Step 4: Heartbeat thread
      #
      # 問題: Redis の subscribe ループはブロッキング待機のため、メッセージが届かない間は
      # sse.write が呼ばれない。クライアントが切断しても IOError が発生せず、
      # ensure ブロックが実行されない。
      #
      # 解決策: 別スレッドで定期的に ping を書き込み、切断を能動的に検出する。
      # ping が IOError を raise した瞬間に subscriber.unsubscribe を呼び、
      # メインスレッドの subscribe ループを終了させる。
      heartbeat_thread = Thread.new do
        loop do
          sleep HEARTBEAT_INTERVAL
          sse.write({}, event: "ping")
        end
      rescue IOError, ActionController::Live::ClientDisconnected
        subscriber&.unsubscribe
      end

      # Step 5: Open a NEW Redis connection for subscribing.
      # The shared REDIS constant cannot be reused here because subscribe() blocks.
      subscriber = Redis.new(url: ENV.fetch("REDIS_URL", "redis://localhost:6379/0"))

      subscriber.subscribe(SseBroadcaster.channel_for(room.id)) do |on|
        on.message do |_channel, raw_payload|
          parsed = JSON.parse(raw_payload)
          # Step 6: Forward Redis message to browser in SSE format
          sse.write(parsed["data"], event: parsed["event"])
        end
      end

    rescue ActionController::Live::ClientDisconnected, IOError
      # Client closed the browser tab or the network dropped.
      # sse.write raises this exception when the socket is gone.
      Rails.logger.info "[SSE] client disconnected: user=#{user.id} room=#{room.id}"

    ensure
      # Step 7: Cleanup — always runs even on abrupt disconnect
      heartbeat_thread&.kill

      # unsubscribe は heartbeat スレッドがすでに呼んでいる場合もあるため
      # Redis::SubscriptionError を無視する
      begin
        subscriber&.unsubscribe
      rescue Redis::SubscriptionError
        # already unsubscribed by heartbeat thread — safe to ignore
      end
      subscriber&.close         # releases the dedicated Redis connection

      # leave エンドポイントが先に呼ばれた場合は membership が既にないので
      # その場合は left イベントを二重 publish しない
      membership = RoomMembership.find_by(user: user, room: room)
      if membership
        membership.destroy
        SseBroadcaster.publish(
          room_id: room.id,
          event_type: "left",
          data: { user: { id: user.id, name: user.name } }
        )
      end

      sse.close  # releases the Puma thread
    end
  end
end
