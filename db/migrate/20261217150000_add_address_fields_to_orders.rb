class AddAddressFieldsToOrders < ActiveRecord::Migration[6.1]
  # delivery_address stays: it now holds the whole address on one line, built from
  # these fields, and older orders keep the address typed into the single box.
  def change
    add_column :orders, :address_line1, :string
    add_column :orders, :address_line2, :string
    add_column :orders, :city, :string
    add_column :orders, :state, :string
    add_column :orders, :zip, :string
  end
end
