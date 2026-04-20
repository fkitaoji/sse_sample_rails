class User < ApplicationRecord
  validates :name, presence: true, length: { maximum: 50 }
  has_many :messages, dependent: :destroy
  has_many :room_memberships, dependent: :destroy
  has_many :rooms, through: :room_memberships
end
