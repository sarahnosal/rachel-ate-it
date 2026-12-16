class AddDeliveryFeeToOrders < ActiveRecord::Migration[6.1]
  def change
    # Included in total. $10 for delivery orders unless the items come to $200 or more.
    add_column :orders, :delivery_fee, :integer, null: false, default: 0
  end
end
