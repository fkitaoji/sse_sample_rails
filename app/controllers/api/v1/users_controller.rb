class Api::V1::UsersController < ApplicationController
  def create
    user = User.find_or_create_by!(name: params[:name])
    render json: { id: user.id, name: user.name }, status: :created
  end
end
