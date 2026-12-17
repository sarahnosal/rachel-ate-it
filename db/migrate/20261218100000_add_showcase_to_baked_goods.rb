class AddShowcaseToBakedGoods < ActiveRecord::Migration[6.1]
  # A showcase listing shows off a finished custom order on the menu. It has no
  # price and can't be bought; customers ask Rachel for one like it instead.
  def change
    add_column :baked_goods, :showcase, :boolean, null: false, default: false
    add_reference :baked_goods, :showcased_from, foreign_key: { to_table: :baked_goods, on_delete: :nullify }, index: { unique: true }
  end
end
