class User < ApplicationRecord

    has_secure_password

    has_many :reviews
    has_many :baked_goods, through: :reviews
    accepts_nested_attributes_for :baked_goods, allow_destroy: true

    has_many :comments
    has_many :blogs, through: :comments

    has_many :cart_items, dependent: :destroy
    has_many :orders, dependent: :destroy

    validates :username, presence: true, uniqueness: true
    validates :name, presence: true
end
