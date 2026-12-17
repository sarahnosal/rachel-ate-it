require 'rails_helper'

RSpec.describe "Admin started checkouts", type: :request do
  let!(:admin) { User.create!(username: "boss", name: "Boss", password: "pw", admin: true) }
  let!(:ann) { User.create!(username: "ann", name: "Ann", password: "pw") }
  let!(:bob) { User.create!(username: "bob", name: "Bob", password: "pw") }
  let!(:bg) { BakedGood.create!(category: "cookies", name: "Cookie", price: 5, description: "Chewy", image: "/image/Cookie.jpeg") }

  def make_order(user, status, at)
    o = user.orders.new(name: user.name, email: "#{user.username}@example.com", fulfillment: "pickup",
                        pickup_date: Date.current + 3, status: status, total: 10, delivery_fee: 0, created_at: at)
    o.order_items.build(baked_good: bg, name: "Cookie", price: 5, quantity: 2)
    o.save!
    o
  end

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  it "lists each customer's latest unpaid checkout" do
    make_order(ann, "expired", 3.days.ago)
    latest = make_order(ann, "awaiting_payment", 1.hour.ago)
    login(admin)
    get "/admin/checkouts"
    body = JSON.parse(response.body)
    expect(body.map { |c| c["id"] }).to eq([latest.id])
    expect(body.first).to include("username" => "ann", "email" => "ann@example.com")
    expect(body.first["order_items"].first["name"]).to eq("Cookie")
  end

  it "leaves out customers who paid afterwards" do
    make_order(bob, "expired", 2.days.ago)
    make_order(bob, "pending", 1.day.ago)
    login(admin)
    get "/admin/checkouts"
    expect(JSON.parse(response.body)).to eq([])
  end

  it "still lists a checkout started after an earlier paid order" do
    make_order(bob, "picked_up", 5.days.ago)
    unpaid = make_order(bob, "expired", 1.day.ago)
    login(admin)
    get "/admin/checkouts"
    expect(JSON.parse(response.body).map { |c| c["id"] }).to eq([unpaid.id])
  end

  it "is admin-only" do
    login(ann)
    get "/admin/checkouts"
    expect(response).to have_http_status(:forbidden)
  end
end
