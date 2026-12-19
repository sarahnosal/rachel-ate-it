class ReplySerializer < ActiveModel::Serializer
  attributes :id, :parent_id, :body, :user_id, :user, :by_owner

  def user
    object.user.name
  end

  # Drives the Owner badge. Goes by the account, since anyone can use any display name.
  def by_owner
    object.user.admin?
  end
end
