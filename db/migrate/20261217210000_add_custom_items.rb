class AddCustomItems < ActiveRecord::Migration[6.1]
  # A custom item is a baked good Rachel makes for one customer, from a conversation.
  # It isn't on the menu: it goes straight into that customer's cart.
  def change
    add_reference :baked_goods, :custom_for, foreign_key: { to_table: :users }
    add_reference :baked_goods, :conversation, foreign_key: { on_delete: :nullify }
    add_column :baked_goods, :custom_quantity, :integer
    add_column :baked_goods, :withdrawn_at, :datetime

    # The message in the conversation that offers it.
    add_reference :messages, :custom_item, foreign_key: { to_table: :baked_goods, on_delete: :nullify }
  end
end
