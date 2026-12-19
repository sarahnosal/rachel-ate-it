class AddUnseenByCustomerToOrders < ActiveRecord::Migration[6.1]
  # Set when Rachel changes an order's status, cleared once the customer has
  # seen their orders list.
  def change
    add_column :orders, :unseen_by_customer, :boolean, null: false, default: false
  end
end
