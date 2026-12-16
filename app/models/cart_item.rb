class CartItem < ApplicationRecord
    belongs_to :user
    belongs_to :baked_good

    validates :baked_good_id, uniqueness: { scope: :user_id }
    validates :quantity, numericality: { only_integer: true, greater_than_or_equal_to: 1 }
end
