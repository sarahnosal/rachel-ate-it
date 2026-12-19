require 'rails_helper'

RSpec.describe "Order status updates for customers", type: :request do
  let!(:admin) { User.create!(username: "boss", name: "Rachel", password: "pw", admin: true) }
  let!(:customer) { User.create!(username: "cust", name: "Pat", password: "pw") }
  let!(:order) do
    cake = BakedGood.create!(category: "cake", name: "Cake", price: 50, description: "d", image: "/i.jpg")
    customer.cart_items.create!(baked_good: cake, quantity: 1)
    attrs = { name: "Pat", email: "p@example.com", fulfillment: "pickup", pickup_date: Date.current + 3 }
    Order.place_from_cart!(customer, attrs).tap(&:mark_paid!)
  end

  def count
    post "/login", params: { username: customer.username, password: "pw" }
    get "/orders/unseen_count"
    JSON.parse(response.body)["count"]
  end

  def change_status(status)
    post "/login", params: { username: admin.username, password: "pw" }
    patch "/admin/orders/#{order.id}", params: { status: status }, as: :json
  end

  it "flags a status change until the customer sees their orders" do
    expect(count).to eq(0)
    change_status("in_progress")
    expect(count).to eq(1)
    get "/orders"
    expect(count).to eq(0)
  end

  it "doesn't flag picking the status it already has" do
    change_status("pending")
    expect(count).to eq(0)
  end
end
