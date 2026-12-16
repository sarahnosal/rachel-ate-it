class CreatePayments < ActiveRecord::Migration[6.1]
  def change
    # One row per Stripe Checkout payment or refund on an order.
    create_table :payments do |t|
      t.references :order, null: false, foreign_key: true
      t.string :kind, null: false        # "order" (first payment), "difference" (paying for added items) or "refund"
      t.string :status, null: false, default: "pending"  # pending, succeeded, expired, failed
      t.integer :amount_cents, null: false
      t.integer :refunded_cents, null: false, default: 0  # for charges: how much has been refunded so far
      t.string :stripe_checkout_session_id
      t.string :stripe_payment_intent_id
      t.string :stripe_refund_id
      t.jsonb :pending_items   # for "difference" payments: the item changes to apply once paid

      t.timestamps
    end
    add_index :payments, :stripe_checkout_session_id, unique: true
  end
end
