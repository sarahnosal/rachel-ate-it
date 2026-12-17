class OrderSerializer < ActiveModel::Serializer
  attributes :id, :name, :email, :phone, :pickup_date, :fulfillment, :delivery_address, :address_line1, :address_line2, :city, :state, :zip, :notes, :subtotal, :delivery_fee, :total, :status, :changeable, :paid, :refunded, :paid_by_card, :created_at
  has_many :order_items

  def changeable
    object.changeable?
  end

  # Dollars currently held for this order (card payments minus refunds).
  def paid
    object.paid_cents / 100.0
  end

  def refunded
    object.refunded_cents / 100.0
  end

  def paid_by_card
    object.paid_by_card?
  end
end
