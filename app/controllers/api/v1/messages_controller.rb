class Api::V1::MessagesController < ApplicationController
  def index
    room = Room.find(params[:room_id])
    messages = room.messages.includes(:user).order(:created_at).last(50)
    render json: messages.map { |m|
      { id: m.id, body: m.body, user: { id: m.user.id, name: m.user.name }, created_at: m.created_at }
    }
  end

  def create
    room = Room.find(params[:room_id])
    user = User.find(params[:user_id])
    message = room.messages.create!(user: user, body: params[:body])

    SseBroadcaster.publish(
      room_id: room.id,
      event_type: "message",
      data: {
        id: message.id,
        body: message.body,
        user: { id: user.id, name: user.name },
        created_at: message.created_at
      }
    )

    render json: { ok: true }, status: :created
  end
end
