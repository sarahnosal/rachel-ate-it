class MessageSerializer < ActiveModel::Serializer
  attributes :id, :body, :from_rachel, :sender_name, :created_at, :custom_item

  def from_rachel
    object.from_rachel?
  end

  # A custom order Rachel offered, and where it stands for the customer.
  def custom_item
    item = object.custom_item
    return nil unless item
    customer = object.conversation.user
    { id: item.id, name: item.name, description: item.description, price: item.price,
      quantity: item.custom_quantity, image: item.image_url,
      status: item.custom_status_for(customer), order_id: item.ordered_order_id }
  end

  def sender_name
    object.from_rachel? ? "Rachel" : object.user.name
  end
end
