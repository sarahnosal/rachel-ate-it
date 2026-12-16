# An unpaid checkout: what the customer was buying and how to reach them.
class AdminCheckoutSerializer < ActiveModel::Serializer
  attributes :id, :username, :name, :email, :phone, :fulfillment, :pickup_date, :delivery_address,
             :notes, :subtotal, :delivery_fee, :total, :created_at
  has_many :order_items

  def username
    object.user&.username
  end
end
