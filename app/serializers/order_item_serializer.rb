class OrderItemSerializer < ActiveModel::Serializer
  attributes :id, :baked_good_id, :custom, :conversation_id, :name, :price, :quantity

  # Custom items link to their conversation instead of a menu page.
  def custom
    object.baked_good&.custom? || false
  end

  def conversation_id
    object.baked_good&.conversation_id
  end
end
