require "rails_helper"

RSpec.describe "Contact details for checkout", type: :request do
  let(:user) { User.create!(username: "pat", password: "pw", name: "Pat") }

  def order(owner, attrs)
    o = owner.orders.new({ name: "Pat", email: "pat@example.com", total: 10, pickup_date: Date.current + 3,
                           status: "pending" }.merge(attrs))
    o.save!
    o
  end

  def details
    post "/login", params: { username: "pat", password: "pw" }
    get "/orders/contact_details"
    JSON.parse(response.body)
  end

  it "is empty before their first order" do
    user
    expect(details.values).to all(be_nil)
  end

  it "takes the latest of each, keeping the address from an older delivery" do
    order(user, { fulfillment: "delivery", email: "old@example.com", phone: "555-234-5678",
                  address_line1: "123 Main St", city: "Chicago", state: "IL", zip: "60601", created_at: 2.days.ago })
    order(user, { email: "new@example.com" })

    expect(details).to include("email" => "new@example.com", "phone" => "(555) 234-5678",
                               "address_line1" => "123 Main St", "city" => "Chicago", "zip" => "60601")
  end

  it "ignores unpaid checkouts and other people's orders" do
    other = User.create!(username: "sam", password: "pw", name: "Sam")
    order(other, { email: "sam@example.com" })
    order(user, { status: "awaiting_payment" })

    expect(details.values).to all(be_nil)
  end
end
