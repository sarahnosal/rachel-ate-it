class BlogSerializer < ActiveModel::Serializer
  attributes :id, :name, :restaurant, :description, :post, :image

  has_many :comments

  def image
    object.image_url
  end
end