class AddFulfillmentToOrders < ActiveRecord::Migration[6.1]
  def change
    # "pickup" or "delivery". pickup_date holds the delivery date for delivered orders.
    add_column :orders, :fulfillment, :string, null: false, default: "pickup"
    add_column :orders, :delivery_address, :text
  end
end
