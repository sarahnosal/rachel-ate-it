require 'rails_helper'

RSpec.describe "Admin changing order status", type: :request do
  let!(:admin) { User.create!(username: "boss", name: "Boss", password: "pw", admin: true) }
  let!(:customer) { User.create!(username: "cust", name: "Cust", password: "pw") }
  let!(:bg) { BakedGood.create!(category: "cookies", name: "Cookie", price: 5, description: "Chewy", image: "/image/Cookie.jpeg") }

  def make_order(fulfillment:, status: "pending")
    attrs = { name: "Cust", email: "c@example.com", fulfillment: fulfillment, status: status, total: 10, delivery_fee: 0 }
    attrs.merge!(fulfillment == "delivery" ? { address_line1: "1 Main St", city: "Chicago", state: "IL", zip: "60601", phone: "555-234-5678" } : { pickup_date: Date.current + 3 })
    o = customer.orders.new(attrs)
    o.order_items.build(baked_good: bg, name: "Cookie", price: 5, quantity: 2)
    o.save!
    o
  end

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  def set_status(order, status)
    patch "/admin/orders/#{order.id}", params: { status: status }, as: :json
  end

  before { login(admin) }

  it "moves a pickup order along" do
    order = make_order(fulfillment: "pickup")
    %w[in_progress ready picked_up].each do |s|
      set_status(order, s)
      expect(response).to have_http_status(:ok)
      expect(order.reload.status).to eq(s)
    end
    expect(JSON.parse(response.body)["status_options"]).to eq(%w[pending in_progress ready picked_up])
  end

  it "lets a delivery order be shipped" do
    order = make_order(fulfillment: "delivery")
    set_status(order, "shipped")
    expect(response).to have_http_status(:ok)
    expect(order.reload.status).to eq("shipped")
  end

  it "finishes a delivery order at shipped, not picked up" do
    order = make_order(fulfillment: "delivery")
    set_status(order, "picked_up")
    expect(response).to have_http_status(:unprocessable_entity)
    set_status(order, "shipped")
    expect(JSON.parse(response.body)["status_options"]).to eq(%w[pending in_progress ready shipped])
  end

  it "won't ship a pickup order" do
    order = make_order(fulfillment: "pickup")
    set_status(order, "shipped")
    expect(response).to have_http_status(:unprocessable_entity)
    expect(order.reload.status).to eq("pending")
  end

  it "won't cancel through the status menu (no refund would happen)" do
    order = make_order(fulfillment: "pickup")
    set_status(order, "cancelled")
    expect(response).to have_http_status(:unprocessable_entity)
    expect(order.reload.status).to eq("pending")
  end

  it "won't change a cancelled order" do
    order = make_order(fulfillment: "pickup", status: "cancelled")
    set_status(order, "in_progress")
    expect(response).to have_http_status(:unprocessable_entity)
    get "/admin/orders"
    expect(JSON.parse(response.body).find { |o| o["id"] == order.id }["status_options"]).to eq([])
  end

  it "won't let a customer change the status" do
    order = make_order(fulfillment: "pickup")
    login(customer)
    set_status(order, "picked_up")
    expect(response).to have_http_status(:forbidden)
    expect(order.reload.status).to eq("pending")
  end

  it "stops the customer editing once work has started" do
    order = make_order(fulfillment: "pickup")
    set_status(order, "in_progress")
    login(customer)
    patch "/orders/#{order.id}", params: { pickup_date: Date.current + 5 }, as: :json
    expect(response).to have_http_status(:unprocessable_entity)
  end
end
