class CartItemSerializer < ActiveModel::Serializer
  attributes :id, :quantity, :baked_good_id, :name, :price, :image

  def name
    object.baked_good.name
  end

  def price
    object.baked_good.price
  end

  def image
    object.baked_good.image_url
  end
end
