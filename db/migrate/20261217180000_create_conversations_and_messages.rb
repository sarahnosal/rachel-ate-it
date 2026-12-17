class CreateConversationsAndMessages < ActiveRecord::Migration[6.1]
  def change
    # A customer's thread with Rachel, optionally about one baked good or order.
    create_table :conversations do |t|
      t.references :user, null: false, foreign_key: { on_delete: :cascade }
      t.string :subject, null: false
      t.references :baked_good, foreign_key: { on_delete: :nullify }
      t.references :order, foreign_key: { on_delete: :nullify }
      t.datetime :last_message_at, null: false
      t.boolean :unread_by_customer, null: false, default: false
      t.boolean :unread_by_admin, null: false, default: false
      t.timestamps
    end
    add_index :conversations, :last_message_at

    create_table :messages do |t|
      t.references :conversation, null: false, foreign_key: { on_delete: :cascade }
      t.references :user, null: false, foreign_key: true  # who sent it
      t.text :body, null: false
      t.timestamps
    end
  end
end
