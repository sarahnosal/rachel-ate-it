require 'rails_helper'

RSpec.describe "New orders for Rachel", type: :request do
  let!(:admin) { User.create!(username: "boss", name: "Rachel", password: "pw", admin: true) }
  let!(:customer) { User.create!(username: "cust", name: "Pat", password: "pw") }
  let!(:order) do
    cake = BakedGood.create!(category: "cake", name: "Cake", price: 50, description: "d", image: "/i.jpg")
    customer.cart_items.create!(baked_good: cake, quantity: 1)
    Order.place_from_cart!(customer, { name: "Pat", email: "p@example.com", fulfillment: "pickup", pickup_date: Date.current + 3 })
  end

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  def count
    get "/admin/orders/unseen_count"
    JSON.parse(response.body)["count"]
  end

  def listed
    get "/admin/orders"
    JSON.parse(response.body).map { |o| o["new_order"] }
  end

  it "counts an order once it's paid, until Rachel sees the list" do
    login(admin)
    expect(count).to eq(0)
    order.mark_paid!
    expect(count).to eq(1)
    expect(listed).to eq([true])
    expect(count).to eq(0)
    expect(listed).to eq([false])
  end

  it "leaves out an order cancelled before she saw it" do
    order.mark_paid!
    order.cancel!
    login(admin)
    expect(count).to eq(0)
  end

  it "is only for Rachel" do
    login(customer)
    get "/admin/orders/unseen_count"
    expect(response).to have_http_status(:forbidden)
  end
end
