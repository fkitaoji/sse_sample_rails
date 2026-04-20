class Room < ApplicationRecord
  validates :name, presence: true, uniqueness: true
  has_many :messages, dependent: :destroy
  has_many :room_memberships, dependent: :destroy
  has_many :members, through: :room_memberships, source: :user
end
