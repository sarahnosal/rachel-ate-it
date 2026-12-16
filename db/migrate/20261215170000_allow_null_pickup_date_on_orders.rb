class AllowNullPickupDateOnOrders < ActiveRecord::Migration[6.1]
  def change
    # Delivery orders no longer have a chosen date; they get a 5-7 business day estimate.
    change_column_null :orders, :pickup_date, true
  end
end
