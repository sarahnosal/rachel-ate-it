require 'rails_helper'

RSpec.describe "Delivery addresses", type: :request do
  let!(:customer) { User.create!(username: "cust", name: "Cust", password: "pw") }
  let!(:bg) { BakedGood.create!(category: "cookies", name: "Cookie", price: 5, description: "Chewy", image: "/image/Cookie.jpeg") }
  let(:address) { { address_line1: "123 Main St", address_line2: "Apt 4", city: "Chicago", state: "IL", zip: "60601" } }

  def build_order(attrs = {})
    o = customer.orders.new({ name: "Cust", email: "c@example.com", fulfillment: "delivery", phone: "555-234-5678",
                              status: "pending", total: 20, delivery_fee: 10 }.merge(attrs))
    o.order_items.build(baked_good: bg, name: "Cookie", price: 5, quantity: 2)
    o
  end

  def login
    post "/login", params: { username: customer.username, password: "pw" }
  end

  describe "placing a delivery order" do
    it "saves the parts and the one-line address shown on orders" do
      order = build_order(address)
      order.save!
      expect(order.reload).to have_attributes(address_line1: "123 Main St", address_line2: "Apt 4", city: "Chicago",
                                              state: "IL", zip: "60601",
                                              delivery_address: "123 Main St, Apt 4, Chicago, IL 60601")
    end

    it "leaves the apartment out when there isn't one" do
      order = build_order(address.merge(address_line2: " "))
      order.save!
      expect(order.delivery_address).to eq("123 Main St, Chicago, IL 60601")
      expect(order.address_line2).to be_nil
    end

    it "tidies spacing, the state and ZIP+4" do
      order = build_order(address.merge(address_line1: "  123   Main St ", state: "il", zip: "606011234"))
      order.save!
      expect(order).to have_attributes(address_line1: "123 Main St", state: "IL", zip: "60601-1234")
    end

    it "requires the street, city, state and ZIP" do
      order = build_order
      expect(order).not_to be_valid
      expect(order.errors.full_messages).to include(
        "Street address can't be blank", "City can't be blank", "State can't be blank", "ZIP code can't be blank")
      expect(order.errors.full_messages.join).not_to include("Apt")
    end

    it "rejects a state or ZIP that isn't real" do
      order = build_order(address.merge(state: "ZZ", zip: "6060"))
      expect(order).not_to be_valid
      expect(order.errors.full_messages).to include("State must be a US state", "ZIP code must be 5 digits, like 60601")
    end

    it "doesn't ask pickup orders for an address" do
      order = build_order(fulfillment: "pickup", pickup_date: Date.current + 3)
      expect(order).to be_valid
    end
  end

  describe "changing the address" do
    before { login }

    it "updates every part, clearing the apartment when it's left blank" do
      order = build_order(address).tap(&:save!)
      patch "/orders/#{order.id}/address", params: { address_line1: "9 Oak Ave", address_line2: "", city: "Evanston", state: "IL", zip: "60201" }, as: :json
      expect(response).to have_http_status(:ok)
      body = JSON.parse(response.body)
      expect(body).to include("address_line1" => "9 Oak Ave", "address_line2" => nil, "city" => "Evanston",
                              "state" => "IL", "zip" => "60201", "delivery_address" => "9 Oak Ave, Evanston, IL 60201")
    end

    it "rejects a missing city" do
      order = build_order(address).tap(&:save!)
      patch "/orders/#{order.id}/address", params: address.merge(city: ""), as: :json
      expect(response).to have_http_status(:unprocessable_entity)
      expect(JSON.parse(response.body)["errors"]).to include("City can't be blank")
      expect(order.reload.city).to eq("Chicago")
    end

    it "keeps older one-line addresses until they're changed" do
      order = build_order(address).tap(&:save!)
      order.update_columns(address_line1: nil, address_line2: nil, city: nil, state: nil, zip: nil,
                           delivery_address: "1 Main St\nChicago IL")
      order.reload.update!(notes: "Leave at the door")
      expect(order.reload.delivery_address).to eq("1 Main St\nChicago IL")

      patch "/orders/#{order.id}/address", params: address, as: :json
      expect(order.reload.delivery_address).to eq("123 Main St, Apt 4, Chicago, IL 60601")
    end
  end
end
