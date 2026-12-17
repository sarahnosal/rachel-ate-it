class CartItemSerializer < ActiveModel::Serializer
  attributes :id, :quantity, :baked_good_id, :custom, :conversation_id, :name, :price, :image

  def name
    object.baked_good.name
  end

  def price
    object.baked_good.price
  end

  def image
    object.baked_good.image_url
  end

  # Custom items link to their conversation instead of a menu page.
  def custom
    object.baked_good&.custom? || false
  end

  def conversation_id
    object.baked_good&.conversation_id
  end
end
