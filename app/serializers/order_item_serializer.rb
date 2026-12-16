class OrderItemSerializer < ActiveModel::Serializer
  attributes :id, :baked_good_id, :name, :price, :quantity
end
