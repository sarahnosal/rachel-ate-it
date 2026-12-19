class AddUnseenByAdminToOrders < ActiveRecord::Migration[6.1]
  # Set when an order is paid for, cleared once Rachel has seen it in her orders
  # list. Orders placed before this existed count as seen.
  def change
    add_column :orders, :unseen_by_admin, :boolean, null: false, default: false
  end
end
