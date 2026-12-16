class CreateOrders < ActiveRecord::Migration[6.1]
  def change
    create_table :orders do |t|
      t.references :user, null: false, foreign_key: true
      t.string :name, null: false
      t.string :email, null: false
      t.string :phone
      t.date :pickup_date, null: false
      t.text :notes
      t.integer :total, null: false

      t.timestamps
    end

    # Name and price are copied from the baked good so the order keeps
    # what the customer saw at checkout even if the menu changes later.
    create_table :order_items do |t|
      t.references :order, null: false, foreign_key: true
      t.references :baked_good, null: false, foreign_key: true
      t.string :name, null: false
      t.integer :price, null: false
      t.integer :quantity, null: false

      t.timestamps
    end
  end
end
