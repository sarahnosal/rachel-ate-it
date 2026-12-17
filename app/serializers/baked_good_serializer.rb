class BakedGoodSerializer < ActiveModel::Serializer
  attributes :id, :name, :description, :price, :category, :image, :custom, :conversation_id, :showcase

  has_many :reviews

  def custom
    object.custom?
  end

  def image
    object.image_url
  end
end
