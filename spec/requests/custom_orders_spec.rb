require 'rails_helper'

RSpec.describe "Custom orders from a conversation", type: :request do
  let!(:admin) { User.create!(username: "boss", name: "Rachel", password: "pw", admin: true) }
  let!(:customer) { User.create!(username: "cust", name: "Pat", password: "pw") }
  let!(:other) { User.create!(username: "other", name: "Sam", password: "pw") }
  let!(:cake) { BakedGood.create!(category: "cake", name: "Vanilla Cake", price: 50, description: "Tall", image: "/image/BdayCake.jpeg") }
  let!(:conversation) { Conversation.start!(customer, subject: "Wedding cake", body: "3 tiers for 40?", baked_good_id: cake.id) }
  let(:offer) { { name: "3-tier vanilla cake", description: "Serves 40, buttercream", price: 180, quantity: 1, base_baked_good_id: cake.id } }

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  def body
    JSON.parse(response.body)
  end

  def make_offer(params = offer)
    login(admin)
    post "/conversations/#{conversation.id}/custom_items", params: params, as: :json
    BakedGood.find_by(custom_for_id: customer.id, name: params[:name])
  end

  def place_paid_order(user, items)
    o = user.orders.new(name: user.name, email: "x@example.com", fulfillment: "pickup", pickup_date: Date.current + 3,
                        status: "pending", total: 0, delivery_fee: 0)
    items.each { |bg, qty| o.order_items.build(baked_good: bg, name: bg.name, price: bg.price, quantity: qty) }
    o.tap(&:save!)
  end

  describe "Rachel offering one" do
    it "puts it in the customer's cart and says so in the conversation" do
      item = make_offer
      expect(response).to have_http_status(:created)
      expect(body).to include("from_rachel" => true)
      expect(body["body"]).to include("3-tier vanilla cake, $180", "in your cart")
      expect(body["custom_item"]).to include("name" => "3-tier vanilla cake", "price" => 180, "quantity" => 1,
                                             "image" => "/image/BdayCake.jpeg", "status" => "in_cart")

      login(customer)
      get "/cart_items"
      expect(body).to match([a_hash_including("baked_good_id" => item.id, "name" => "3-tier vanilla cake", "price" => 180,
                                              "quantity" => 1, "custom" => true, "conversation_id" => conversation.id)])
      get "/conversations/unread_count"
      expect(body["count"]).to eq(1)
    end

    it "can be several of something, priced each" do
      make_offer(name: "Cookie dozens", description: "Chocolate chip", price: 30, quantity: 4)
      expect(body["body"]).to include("$120 (4 × $30)")
      login(customer)
      get "/cart_items"
      expect(body.first).to include("quantity" => 4, "price" => 30)
    end

    it "uses a placeholder picture when it isn't based on a menu item" do
      make_offer(offer.except(:base_baked_good_id))
      expect(body["custom_item"]["image"]).to eq("/image/custom-order.svg")
    end

    it "needs a name, description, price and quantity" do
      make_offer(name: "", description: "", price: 0, quantity: 0)
      expect(response).to have_http_status(:unprocessable_entity)
      expect(body["errors"]).to include("Name can't be blank", "Description can't be blank", "Price must be greater than 0")
      expect(customer.cart_items.count).to eq(0)
      expect(conversation.messages.count).to eq(1)
    end

    it "is only for Rachel" do
      login(customer)
      post "/conversations/#{conversation.id}/custom_items", params: offer, as: :json
      expect(response).to have_http_status(:forbidden)
      expect(BakedGood.where.not(custom_for_id: nil).count).to eq(0)
    end
  end

  describe "keeping it private" do
    let!(:item) { make_offer }

    it "isn't on the menu" do
      get "/baked_goods"
      expect(body.map { |g| g["id"] }).to eq([cake.id])
    end

    it "can only be seen by its customer and Rachel" do
      login(other)
      get "/baked_goods/#{item.id}"
      expect(response).to have_http_status(:not_found)
      delete "/logout"
      get "/baked_goods/#{item.id}"
      expect(response).to have_http_status(:not_found)
      login(customer)
      get "/baked_goods/#{item.id}"
      expect(response).to have_http_status(:ok)
    end

    it "can't go in anyone else's cart" do
      login(other)
      post "/cart_items", params: { baked_good_id: item.id }
      expect(response).to have_http_status(:unprocessable_entity)
      expect(other.cart_items.count).to eq(0)
    end

    it "can't be reviewed" do
      login(customer)
      post "/baked_goods/#{item.id}/reviews", params: { review: { baked_good_id: item.id, score: 5, comment: "Yum" } }
      expect(response).to have_http_status(:unprocessable_entity)
    end
  end

  describe "in the customer's cart" do
    let!(:item) { make_offer(offer.merge(quantity: 2)) }
    before { login(customer) }

    it "keeps the quantity Rachel set" do
      cart_item = customer.cart_items.find_by!(baked_good: item)
      patch "/cart_items/#{cart_item.id}", params: { quantity: 5 }
      expect(response).to have_http_status(:unprocessable_entity)
      expect(body["errors"].first).to include("Rachel set the quantity")
      post "/cart_items", params: { baked_good_id: item.id, quantity: 3 }
      expect(cart_item.reload.quantity).to eq(2)
    end

    it "can be put back after removing it, at the same quantity" do
      cart_item = customer.cart_items.find_by!(baked_good: item)
      delete "/cart_items/#{cart_item.id}"
      get "/conversations/#{conversation.id}"
      expect(body["messages"].last["custom_item"]["status"]).to eq("not_in_cart")

      post "/cart_items", params: { baked_good_id: item.id }
      expect(response).to have_http_status(:created)
      expect(body["quantity"]).to eq(2)
    end

    it "shows as ordered once paid for, and can't be bought twice" do
      order = place_paid_order(customer, item => 2)
      customer.cart_items.destroy_all
      get "/conversations/#{conversation.id}"
      expect(body["messages"].last["custom_item"]).to include("status" => "ordered", "order_id" => order.id)

      post "/cart_items", params: { baked_good_id: item.id }
      expect(response).to have_http_status(:unprocessable_entity)
      expect(body["errors"]).to include("You've already ordered this custom item")

      get "/orders"
      expect(body.first["order_items"].first).to include("custom" => true, "conversation_id" => conversation.id)
    end
  end

  describe "withdrawing it" do
    let!(:item) { make_offer }

    it "takes it out of the cart and stops it being re-added" do
      patch "/baked_goods/#{item.id}/withdraw"
      expect(response).to have_http_status(:no_content)
      expect(customer.cart_items.count).to eq(0)

      login(customer)
      get "/conversations/#{conversation.id}"
      expect(body["messages"].last["custom_item"]["status"]).to eq("withdrawn")
      post "/cart_items", params: { baked_good_id: item.id }
      expect(body["errors"]).to include("Rachel withdrew this custom order")
    end

    it "isn't possible once it's been ordered" do
      place_paid_order(customer, item => 1)
      patch "/baked_goods/#{item.id}/withdraw"
      expect(response).to have_http_status(:unprocessable_entity)
      expect(item.reload).not_to be_withdrawn
    end

    it "is only for Rachel" do
      login(customer)
      patch "/baked_goods/#{item.id}/withdraw"
      expect(response).to have_http_status(:forbidden)
    end
  end

  describe "editing a placed order" do
    let!(:item) { make_offer }
    let!(:order) { place_paid_order(customer, item => 1, cake => 1) }

    it "won't change a custom item's quantity, but other items still change" do
      expect { order.change_items!([{ baked_good_id: item.id, quantity: 3 }, { baked_good_id: cake.id, quantity: 1 }]) }
        .to raise_error(ActiveRecord::RecordInvalid, /Custom order quantities can't be changed/)
      order.change_items!([{ baked_good_id: item.id, quantity: 1 }, { baked_good_id: cake.id, quantity: 2 }])
      expect(order.reload.order_items.find_by(baked_good: cake).quantity).to eq(2)
    end

    it "won't add someone else's custom item" do
      theirs = BakedGood.create!(custom_for: other, name: "Pie", description: "Pecan", price: 20, custom_quantity: 1)
      expect { order.change_items!([{ baked_good_id: item.id, quantity: 1 }, { baked_good_id: theirs.id, quantity: 1 }]) }
        .to raise_error(ActiveRecord::RecordInvalid, /isn't available/)
    end
  end

  describe "showcasing it once it's finished" do
    let!(:item) { make_offer(offer.merge(category: "cake")) }
    let!(:order) { place_paid_order(customer, item => 1) }

    def finish(order, statuses = %w[in_progress ready picked_up])
      login(admin)
      statuses.each { |s| patch "/admin/orders/#{order.id}", params: { status: s }, as: :json }
    end

    def showcases
      BakedGood.where(showcase: true)
    end

    it "isn't on the menu until the order is picked up" do
      finish(order, %w[in_progress ready])
      expect(showcases.count).to eq(0)
      finish(order, %w[picked_up])
      expect(showcases.count).to eq(1)
    end

    it "lists it on the menu without a price, with the same details" do
      finish(order)
      get "/baked_goods"
      listing = body.find { |g| g["showcase"] }
      expect(listing).to include("name" => "3-tier vanilla cake", "description" => "Serves 40, buttercream",
                                 "category" => "cake", "price" => nil, "image" => "/image/BdayCake.jpeg", "custom" => false)
    end

    it "does the same for shipped delivery orders, once" do
      order.update_columns(fulfillment: "delivery", pickup_date: nil, address_line1: "1 Main St", city: "Chicago",
                           state: "IL", zip: "60601", phone: "(555) 234-5678")
      finish(order, %w[in_progress ready shipped])
      expect(showcases.count).to eq(1)
      expect(showcases.first.showcased_from_id).to eq(item.id)
      item.showcase!
      expect(showcases.count).to eq(1)
    end

    it "can't be bought, but the customer can ask about it" do
      finish(order)
      listing = showcases.first
      login(other)
      post "/cart_items", params: { baked_good_id: listing.id }
      expect(response).to have_http_status(:unprocessable_entity)
      expect(body["errors"].first).to include("custom creation")

      post "/conversations", params: { subject: "One like this?", body: "For my birthday", baked_good_id: listing.id }, as: :json
      expect(response).to have_http_status(:created)
    end

    it "lets Rachel edit it, photo included, without a price" do
      finish(order)
      listing = showcases.first
      patch "/baked_goods/#{listing.id}", params: { description: "A showstopper for 40",
                                                    photo: fixture_file_upload("cookie.jpeg", "image/jpeg") }
      expect(response).to have_http_status(:ok)
      expect(body).to include("description" => "A showstopper for 40", "price" => nil)
      expect(body["image"]).to start_with("/baked_goods/#{listing.id}/photo")
    end

    it "uses the placeholder picture when the custom order had none" do
      plain = make_offer(offer.except(:base_baked_good_id).merge(name: "Plain cake"))
      finish(place_paid_order(customer, plain => 1))
      expect(BakedGood.find_by(showcased_from_id: plain.id).image_url).to eq("/image/custom-order.svg")
    end

    it "never showcases withdrawn or cancelled offers" do
      withdrawn = make_offer(offer.merge(name: "Withdrawn cake"))
      patch "/baked_goods/#{withdrawn.id}/withdraw"
      order.update!(status: "cancelled")
      expect(showcases.count).to eq(0)
    end
  end
end
