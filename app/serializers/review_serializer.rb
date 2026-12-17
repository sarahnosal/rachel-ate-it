class ReviewSerializer < ActiveModel::Serializer
  attributes :id, :score, :comment, :user_id, :user, :baked_good_id, :baked_good, :image, :by_owner

  has_one :user
  has_one :baked_good
  has_many :replies

  def user
    object.user.name
  end

  # Drives the Owner badge. Goes by the account, since anyone can use any display name.
  def by_owner
    object.user.admin?
  end

  def baked_good
    object.baked_good.name
  end

  def image
    object.baked_good.image_url
  end
end

