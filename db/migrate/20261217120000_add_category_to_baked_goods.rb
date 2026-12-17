class AddCategoryToBakedGoods < ActiveRecord::Migration[6.1]
  # The menu items so far, by name. Anything else added since is left blank and
  # will ask for a category the next time it is edited.
  ORIGINAL_CATEGORIES = {
    "Vanilla Cake" => "cake",
    "Red Velvet Cake" => "cake",
    "Pumpkin Cake" => "cake",
    "Pumpkin Cookies" => "cookies",
    "Chocolate Chip Cookies" => "cookies",
    "Caramel Macarons" => "cookies",
    "Madeleines" => "cookies",
    "Vegan Brownies" => "bars",
    "Fruit Pizza" => "pies_tarts",
    "Tiramisu" => "custards_mousses",
    # Added later through the admin form.
    "Lemon Curd Tarte" => "pies_tarts",
    "Lemon Curd Macarons" => "cookies",
    "Birthday Cake Macarons" => "cookies",
    "Pumpkin Whoopie Pies" => "cookies",
  }

  def up
    add_column :baked_goods, :category, :string
    add_index :baked_goods, :category
    ORIGINAL_CATEGORIES.each do |name, category|
      execute "UPDATE baked_goods SET category = #{quote(category)} WHERE name = #{quote(name)}"
    end
  end

  def down
    remove_index :baked_goods, :category
    remove_column :baked_goods, :category
  end

  private

  def quote(value)
    connection.quote(value)
  end
end
