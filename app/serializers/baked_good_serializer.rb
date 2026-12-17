class BakedGoodSerializer < ActiveModel::Serializer
  attributes :id, :name, :description, :price, :category, :image

  has_many :reviews

  def image
    object.image_url
  end
end
