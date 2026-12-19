# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema.define(version: 2026_12_19_140000) do

  # These are extensions that must be enabled in order to support this database
  enable_extension "citext"
  enable_extension "plpgsql"

  create_table "baked_good_photos", force: :cascade do |t|
    t.bigint "baked_good_id", null: false
    t.binary "data", null: false
    t.string "content_type", null: false
    t.integer "byte_size", null: false
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.index ["baked_good_id"], name: "index_baked_good_photos_on_baked_good_id", unique: true
  end

  create_table "baked_goods", force: :cascade do |t|
    t.string "name"
    t.integer "price"
    t.string "image"
    t.string "description"
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.string "category"
    t.bigint "custom_for_id"
    t.bigint "conversation_id"
    t.integer "custom_quantity"
    t.datetime "withdrawn_at"
    t.boolean "showcase", default: false, null: false
    t.bigint "showcased_from_id"
    t.index ["category"], name: "index_baked_goods_on_category"
    t.index ["conversation_id"], name: "index_baked_goods_on_conversation_id"
    t.index ["custom_for_id"], name: "index_baked_goods_on_custom_for_id"
    t.index ["showcased_from_id"], name: "index_baked_goods_on_showcased_from_id", unique: true
  end

  create_table "blog_photos", force: :cascade do |t|
    t.bigint "blog_id", null: false
    t.binary "data", null: false
    t.string "content_type", null: false
    t.integer "byte_size", null: false
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.index ["blog_id"], name: "index_blog_photos_on_blog_id", unique: true
  end

  create_table "blogs", force: :cascade do |t|
    t.string "name"
    t.string "restaurant"
    t.string "description"
    t.string "post"
    t.string "image"
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
  end

  create_table "cart_items", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "baked_good_id", null: false
    t.integer "quantity", default: 1, null: false
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.index ["baked_good_id"], name: "index_cart_items_on_baked_good_id"
    t.index ["user_id", "baked_good_id"], name: "index_cart_items_on_user_id_and_baked_good_id", unique: true
    t.index ["user_id"], name: "index_cart_items_on_user_id"
  end

  create_table "comments", force: :cascade do |t|
    t.integer "blog_id"
    t.integer "user_id"
    t.string "bcomment"
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
  end

  create_table "conversations", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "subject", null: false
    t.bigint "baked_good_id"
    t.bigint "order_id"
    t.datetime "last_message_at", null: false
    t.boolean "unread_by_customer", default: false, null: false
    t.boolean "unread_by_admin", default: false, null: false
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.index ["baked_good_id"], name: "index_conversations_on_baked_good_id"
    t.index ["last_message_at"], name: "index_conversations_on_last_message_at"
    t.index ["order_id"], name: "index_conversations_on_order_id"
    t.index ["user_id"], name: "index_conversations_on_user_id"
  end

  create_table "messages", force: :cascade do |t|
    t.bigint "conversation_id", null: false
    t.bigint "user_id", null: false
    t.text "body", null: false
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.bigint "custom_item_id"
    t.index ["conversation_id"], name: "index_messages_on_conversation_id"
    t.index ["custom_item_id"], name: "index_messages_on_custom_item_id"
    t.index ["user_id"], name: "index_messages_on_user_id"
  end

  create_table "order_items", force: :cascade do |t|
    t.bigint "order_id", null: false
    t.bigint "baked_good_id", null: false
    t.string "name", null: false
    t.integer "price", null: false
    t.integer "quantity", null: false
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.index ["baked_good_id"], name: "index_order_items_on_baked_good_id"
    t.index ["order_id"], name: "index_order_items_on_order_id"
  end

  create_table "orders", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "name", null: false
    t.string "email", null: false
    t.string "phone"
    t.date "pickup_date"
    t.text "notes"
    t.integer "total", null: false
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.string "status", default: "pending", null: false
    t.string "fulfillment", default: "pickup", null: false
    t.text "delivery_address"
    t.integer "delivery_fee", default: 0, null: false
    t.string "address_line1"
    t.string "address_line2"
    t.string "city"
    t.string "state"
    t.string "zip"
    t.boolean "unseen_by_admin", default: false, null: false
    t.boolean "unseen_by_customer", default: false, null: false
    t.index ["user_id"], name: "index_orders_on_user_id"
  end

  create_table "payments", force: :cascade do |t|
    t.bigint "order_id", null: false
    t.string "kind", null: false
    t.string "status", default: "pending", null: false
    t.integer "amount_cents", null: false
    t.integer "refunded_cents", default: 0, null: false
    t.string "stripe_checkout_session_id"
    t.string "stripe_payment_intent_id"
    t.string "stripe_refund_id"
    t.jsonb "pending_items"
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.index ["order_id"], name: "index_payments_on_order_id"
    t.index ["stripe_checkout_session_id"], name: "index_payments_on_stripe_checkout_session_id", unique: true
  end

  create_table "replies", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "review_id"
    t.bigint "comment_id"
    t.text "body", null: false
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.bigint "parent_id"
    t.index ["comment_id"], name: "index_replies_on_comment_id"
    t.index ["parent_id"], name: "index_replies_on_parent_id"
    t.index ["review_id"], name: "index_replies_on_review_id"
    t.index ["user_id"], name: "index_replies_on_user_id"
    t.check_constraint "num_nonnulls(review_id, comment_id) = 1", name: "replies_one_parent"
  end

  create_table "reviews", force: :cascade do |t|
    t.integer "user_id"
    t.integer "baked_good_id"
    t.string "comment"
    t.integer "score"
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
  end

  create_table "users", force: :cascade do |t|
    t.citext "username"
    t.string "name"
    t.string "password_digest"
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.boolean "admin", default: false, null: false
    t.index ["username"], name: "index_users_on_username", unique: true
  end

  add_foreign_key "baked_good_photos", "baked_goods"
  add_foreign_key "baked_goods", "baked_goods", column: "showcased_from_id", on_delete: :nullify
  add_foreign_key "baked_goods", "conversations", on_delete: :nullify
  add_foreign_key "baked_goods", "users", column: "custom_for_id"
  add_foreign_key "blog_photos", "blogs"
  add_foreign_key "cart_items", "baked_goods"
  add_foreign_key "cart_items", "users"
  add_foreign_key "conversations", "baked_goods", on_delete: :nullify
  add_foreign_key "conversations", "orders", on_delete: :nullify
  add_foreign_key "conversations", "users", on_delete: :cascade
  add_foreign_key "messages", "baked_goods", column: "custom_item_id", on_delete: :nullify
  add_foreign_key "messages", "conversations", on_delete: :cascade
  add_foreign_key "messages", "users"
  add_foreign_key "order_items", "baked_goods"
  add_foreign_key "order_items", "orders"
  add_foreign_key "orders", "users"
  add_foreign_key "payments", "orders"
  add_foreign_key "replies", "comments", on_delete: :cascade
  add_foreign_key "replies", "replies", column: "parent_id", on_delete: :cascade
  add_foreign_key "replies", "reviews", on_delete: :cascade
  add_foreign_key "replies", "users"
end
