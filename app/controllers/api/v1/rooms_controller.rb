class Api::V1::RoomsController < ApplicationController
  def index
    rooms = Room.all.order(:name)
    render json: rooms.map { |r| { id: r.id, name: r.name } }
  end

  def create
    room = Room.create!(name: params[:name])
    render json: { id: room.id, name: room.name }, status: :created
  end

  def destroy
    room = Room.find(params[:id])
    # 接続中のクライアントに通知してから削除する
    SseBroadcaster.publish(
      room_id: room.id,
      event_type: "room_deleted",
      data: { room: { id: room.id, name: room.name } }
    )
    room.destroy
    head :no_content
  end

  def leave
    room = Room.find(params[:id])
    user = User.find(params[:user_id])
    membership = RoomMembership.find_by(user: user, room: room)
    if membership
      membership.destroy
      SseBroadcaster.publish(
        room_id: room.id,
        event_type: "left",
        data: { user: { id: user.id, name: user.name } }
      )
    end
    head :no_content
  end
end
