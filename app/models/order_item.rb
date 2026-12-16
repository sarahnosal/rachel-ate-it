class OrderItem < ApplicationRecord
    belongs_to :order
    belongs_to :baked_good

    validates :quantity, numericality: { only_integer: true, greater_than_or_equal_to: 1 }
end
