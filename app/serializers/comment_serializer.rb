class CommentSerializer < ActiveModel::Serializer
  attributes :id, :bcomment, :user_id, :user, :blog_id, :blog, :image, :by_owner

  has_one :user
  has_one :blog
  has_many :replies

  def user
    object.user.name
  end

  # Drives the Owner badge. Goes by the account, since anyone can use any display name.
  def by_owner
    object.user.admin?
  end

  def blog
    object.blog.name
  end

  def image
    object.blog.image_url
  end
  
end
