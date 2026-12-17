require 'rails_helper'

RSpec.describe "Admin orders", type: :request do
  let!(:customer) { User.create!(username: "cust", name: "Cust", password: "pw") }
  let!(:admin) { User.create!(username: "boss", name: "Boss", password: "pw", admin: true) }
  let!(:bg) { BakedGood.create!(category: "cookies", name: "Cookie", price: 5, description: "Chewy", image: "/image/Cookie.jpeg") }

  before do
    o = customer.orders.new(name: "Cust", email: "c@example.com", pickup_date: Date.current + 3, fulfillment: "pickup", status: "pending", total: 10, delivery_fee: 0)
    o.order_items.build(baked_good: bg, name: "Cookie", price: 5, quantity: 2)
    o.save!
    customer.orders.create!(name: "Cust", email: "c@example.com", pickup_date: Date.current + 3, fulfillment: "pickup", status: "awaiting_payment", total: 5, delivery_fee: 0)
  end

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  it "lists every placed order for an admin" do
    login(admin)
    get "/admin/orders"
    expect(response).to have_http_status(:ok)
    body = JSON.parse(response.body)
    expect(body.length).to eq(1)
    expect(body.first["username"]).to eq("cust")
    expect(body.first["order_items"].first["name"]).to eq("Cookie")
  end

  it "refuses regular customers" do
    login(customer)
    get "/admin/orders"
    expect(response).to have_http_status(:forbidden)
  end

  it "refuses logged-out visitors" do
    get "/admin/orders"
    expect(response).to have_http_status(:unauthorized)
  end

  it "includes the admin flag on /me" do
    login(admin)
    get "/me"
    expect(JSON.parse(response.body)["admin"]).to eq(true)
  end
end

RSpec.describe "Admin and the cart", type: :request do
  let!(:admin) { User.create!(username: "boss", name: "Boss", password: "pw", admin: true) }
  let!(:customer) { User.create!(username: "cust", name: "Cust", password: "pw") }
  let!(:bg) { BakedGood.create!(category: "cookies", name: "Cookie", price: 5, description: "Chewy", image: "/image/Cookie.jpeg") }

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  it "won't let the admin use the cart" do
    login(admin)
    get "/cart_items"
    expect(response).to have_http_status(:forbidden)
    post "/cart_items", params: { baked_good_id: bg.id }
    expect(response).to have_http_status(:forbidden)
    expect(admin.cart_items.count).to eq(0)
  end

  it "won't let the admin place an order" do
    login(admin)
    post "/orders", params: { name: "Boss", email: "b@example.com", pickup_date: Date.current + 3, fulfillment: "pickup" }
    expect(response).to have_http_status(:forbidden)
    expect(Order.count).to eq(0)
  end

  it "still lets customers use the cart" do
    login(customer)
    post "/cart_items", params: { baked_good_id: bg.id }
    expect(response).to have_http_status(:created)
  end
end
