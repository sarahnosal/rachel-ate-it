require 'rails_helper'

RSpec.describe "Messaging Rachel", type: :request do
  let!(:admin) { User.create!(username: "boss", name: "Rachel", password: "pw", admin: true) }
  let!(:customer) { User.create!(username: "cust", name: "Pat", password: "pw") }
  let!(:other) { User.create!(username: "other", name: "Sam", password: "pw") }
  let!(:cake) { BakedGood.create!(category: "cake", name: "Vanilla Cake", price: 50, description: "Tall", image: "/image/BdayCake.jpeg") }

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  def body
    JSON.parse(response.body)
  end

  def start(params = {})
    post "/conversations", params: { subject: "Birthday cake", body: "Can you do a 3-tier one?" }.merge(params), as: :json
  end

  def unread_count
    get "/conversations/unread_count"
    body["count"]
  end

  def make_order(user)
    o = user.orders.new(name: user.name, email: "x@example.com", fulfillment: "pickup", pickup_date: Date.current + 3,
                        status: "pending", total: 50, delivery_fee: 0)
    o.order_items.build(baked_good: cake, name: "Vanilla Cake", price: 50, quantity: 1)
    o.tap(&:save!)
  end

  describe "starting a conversation" do
    before { login(customer) }

    it "saves the subject and first message" do
      start
      expect(response).to have_http_status(:created)
      expect(body).to include("subject" => "Birthday cake", "customer_name" => "Pat", "unread" => false)
      expect(body["messages"]).to match([a_hash_including("body" => "Can you do a 3-tier one?", "from_rachel" => false, "sender_name" => "Pat")])
    end

    it "can be about a baked good" do
      start(baked_good_id: cake.id)
      expect(body["baked_good"]).to eq("id" => cake.id, "name" => "Vanilla Cake", "image" => "/image/BdayCake.jpeg")
    end

    it "can be about one of your own orders, but not someone else's" do
      mine = make_order(customer)
      theirs = make_order(other)
      start(order_id: mine.id)
      expect(body["order_id"]).to eq(mine.id)

      start(order_id: theirs.id)
      expect(response).to have_http_status(:unprocessable_entity)
      expect(body["errors"]).to include("Order isn't one of your orders")
    end

    it "requires a subject and a message" do
      start(subject: " ", body: "")
      expect(response).to have_http_status(:unprocessable_entity)
      expect(body["errors"]).to include("Subject can't be blank", "Message can't be blank")
      expect(Conversation.count).to eq(0)
    end

    it "rejects a baked good that doesn't exist" do
      start(baked_good_id: 999_999)
      expect(response).to have_http_status(:unprocessable_entity)
      expect(body["errors"]).to include("Baked good isn't on the menu anymore")
    end

    it "is for customers: Rachel replies instead" do
      login(admin)
      start
      expect(response).to have_http_status(:forbidden)
    end

    it "needs a login" do
      delete "/logout"
      start
      expect(response).to have_http_status(:unauthorized)
    end
  end

  describe "the back-and-forth" do
    let(:conversation) { Conversation.start!(customer, subject: "Cookies for 50", body: "Do you take big orders?") }

    it "goes to Rachel's inbox, unread, and both sides can reply" do
      conversation
      login(admin)
      expect(unread_count).to eq(1)
      get "/conversations"
      expect(body).to match([a_hash_including("subject" => "Cookies for 50", "customer_name" => "Pat", "unread" => true,
                                               "preview" => { "body" => "Do you take big orders?", "from_rachel" => false })])

      get "/conversations/#{conversation.id}"
      expect(unread_count).to eq(0)

      post "/conversations/#{conversation.id}/messages", params: { body: "Yes! How many dozen?" }, as: :json
      expect(response).to have_http_status(:created)
      expect(body).to include("body" => "Yes! How many dozen?", "from_rachel" => true, "sender_name" => "Rachel")

      login(customer)
      expect(unread_count).to eq(1)
      get "/conversations/#{conversation.id}"
      expect(body["messages"].map { |m| [m["sender_name"], m["body"]] }).to eq([
        ["Pat", "Do you take big orders?"], ["Rachel", "Yes! How many dozen?"]
      ])
      expect(unread_count).to eq(0)

      post "/conversations/#{conversation.id}/messages", params: { body: "Four, please" }, as: :json
      login(admin)
      expect(unread_count).to eq(1)
    end

    it "lists the most recent activity first" do
      older = conversation
      newer = Conversation.start!(customer, subject: "Pies", body: "Pecan?")
      login(customer)
      post "/conversations/#{older.id}/messages", params: { body: "Bumping this" }, as: :json
      get "/conversations"
      expect(body.map { |c| c["id"] }).to eq([older.id, newer.id])
    end

    it "keeps conversations private to their customer" do
      login(other)
      get "/conversations"
      expect(body).to eq([])
      get "/conversations/#{conversation.id}"
      expect(response).to have_http_status(:not_found)
      post "/conversations/#{conversation.id}/messages", params: { body: "Hi" }, as: :json
      expect(response).to have_http_status(:not_found)
      expect(conversation.messages.count).to eq(1)
    end

    it "won't send a blank reply" do
      login(customer)
      post "/conversations/#{conversation.id}/messages", params: { body: "  " }, as: :json
      expect(response).to have_http_status(:unprocessable_entity)
      expect(body["errors"]).to include("Message can't be blank")
    end

    it "keeps the conversation when the baked good it was about is deleted" do
      about_cake = Conversation.start!(customer, subject: "Cake", body: "Gluten free?", baked_good_id: cake.id)
      cake.destroy
      login(customer)
      get "/conversations/#{about_cake.id}"
      expect(body).to include("subject" => "Cake", "baked_good" => nil)
    end
  end
end
