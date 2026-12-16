class AddAdminToUsers < ActiveRecord::Migration[6.1]
  def up
    add_column :users, :admin, :boolean, default: false, null: false
    # Rachel's account, which runs the shop.
    execute "UPDATE users SET admin = TRUE WHERE username = 'admin'"
  end

  def down
    remove_column :users, :admin
  end
end
