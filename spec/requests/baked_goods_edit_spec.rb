require 'rails_helper'

RSpec.describe "Editing baked goods", type: :request do
  let!(:admin) { User.create!(username: "boss", name: "Boss", password: "pw", admin: true) }
  let!(:customer) { User.create!(username: "cust", name: "Cust", password: "pw") }
  let!(:good) { BakedGood.create!(category: "cookies", name: "Cookie", price: 5, description: "Chewy", image: "/image/Cookie.jpeg") }
  let(:jpeg) { File.binread(file_fixture("cookie.jpeg")) }

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  def body
    JSON.parse(response.body)
  end

  def edit(params)
    patch "/baked_goods/#{good.id}", params: params
  end

  def upload(bytes, name = "new.jpg", type = "image/jpeg")
    dir = Dir.mktmpdir
    (@dirs ||= []) << dir
    File.binwrite(File.join(dir, name), bytes)
    Rack::Test::UploadedFile.new(File.join(dir, name), type, true)
  end

  after { @dirs&.each { |dir| FileUtils.remove_entry(dir) } }

  describe "the details" do
    before { login(admin) }

    it "changes name, price and description together" do
      edit(name: "Big Cookie", price: "8", description: "Chewier")
      expect(response).to have_http_status(:ok)
      expect(body).to include("id" => good.id, "name" => "Big Cookie", "price" => 8, "description" => "Chewier", "image" => "/image/Cookie.jpeg")
      expect(good.reload).to have_attributes(name: "Big Cookie", price: 8, description: "Chewier")
    end

    it "changes the category" do
      edit(category: "bars")
      expect(response).to have_http_status(:ok)
      expect(body["category"]).to eq("bars")
      expect(good.reload).to have_attributes(category: "bars", name: "Cookie")
    end

    it "changes one field and leaves the rest alone" do
      edit(price: "9")
      expect(good.reload).to have_attributes(name: "Cookie", price: 9, description: "Chewy", image: "/image/Cookie.jpeg")
    end

    it "rejects blanks" do
      edit(name: " ", description: "")
      expect(response).to have_http_status(:unprocessable_entity)
      expect(body["errors"]).to include("Name can't be blank", "Description can't be blank")
      expect(good.reload).to have_attributes(name: "Cookie", description: "Chewy")
    end

    ["", "0", "-4", "12.50", "free", "1000000", "99999999999999999999"].each do |price|
      it "rejects a price of #{price.inspect}" do
        edit(price: price)
        expect(response).to have_http_status(:unprocessable_entity)
        expect(good.reload.price).to eq(5)
      end
    end

    it "only changes what the form edits" do
      id = good.id
      edit(name: "Renamed", image: "https://example.com/evil.png", id_override: 99, created_at: "2001-01-01")
      expect(good.reload).to have_attributes(id: id, name: "Renamed", image: "/image/Cookie.jpeg")
      expect(good.created_at.year).not_to eq(2001)
    end

    it "keeps its place on the menu" do
      others = %w[Pie Tart].map { |n| BakedGood.create!(category: "cookies", name: n, price: 9, description: "Good", image: "/image/#{n}.jpeg") }
      edit(price: "8")
      get "/baked_goods"
      expect(body.map { |g| g["id"] }).to eq([good, *others].map(&:id))
    end

    it "shows up on the menu, in carts and on reviews" do
      CartItem.create!(user: customer, baked_good: good, quantity: 2)
      Review.create!(user: customer, baked_good: good, score: 5, comment: "Yum")
      edit(name: "Big Cookie", price: "8")
      get "/baked_goods"
      expect(body.first).to include("name" => "Big Cookie", "price" => 8)
      login(customer)
      get "/cart_items"
      expect(body.first).to include("name" => "Big Cookie", "price" => 8)
      get "/reviews"
      expect(body.first).to include("baked_good" => "Big Cookie")
    end
  end

  describe "the photo" do
    before { login(admin) }

    it "replaces a bundled picture" do
      edit(photo: upload(jpeg))
      expect(response).to have_http_status(:ok)
      expect(body["image"]).to start_with("/baked_goods/#{good.id}/photo?v=")
      get body["image"]
      expect(response.body.b).to eq(jpeg)
    end

    it "replaces an uploaded photo, at a new URL so browsers don't show the cached one" do
      edit(photo: upload(jpeg))
      first = body["image"]
      newer = jpeg + "newer".b
      edit(photo: upload(newer))
      second = body["image"]
      expect(second).not_to eq(first)
      expect(BakedGoodPhoto.where(baked_good_id: good.id).count).to eq(1)
      get second
      expect(response.body.b).to eq(newer)
    end

    it "gets a new URL when only the photo changes" do
      edit(photo: upload(jpeg))
      first = body["image"]
      edit(photo: upload(jpeg + "x".b))
      get "/baked_goods/#{good.id}"
      expect(body["image"]).not_to eq(first)
    end

    it "keeps the uploaded photo when only the details change" do
      edit(photo: upload(jpeg))
      edit(price: "7")
      get body["image"]
      expect(response.body.b).to eq(jpeg)
    end

    { "not an image" => ["just some text", "notes.txt"],
      "not an image, named like one" => ["just some text", "broken.jpg"],
      "empty" => ["", "empty.jpg"] }.each do |what, (bytes, name)|
      it "keeps the bundled picture and details when the new file is #{what}" do
        edit(name: "Renamed", photo: upload(bytes, name))
        expect(response).to have_http_status(:unprocessable_entity)
        expect(body["errors"]).to eq(["Photo must be a JPEG, PNG, WebP or GIF image"])
        expect(good.reload).to have_attributes(name: "Cookie", image: "/image/Cookie.jpeg")
      end

      it "keeps the uploaded photo when the new file is #{what}" do
        edit(photo: upload(jpeg))
        edit(photo: upload(bytes, name))
        expect(response).to have_http_status(:unprocessable_entity)
        expect(BakedGoodPhoto.find_by!(baked_good_id: good.id).data.b).to eq(jpeg)
      end
    end

    it "keeps the old photo when the new one is over 5 MB" do
      edit(photo: upload(jpeg))
      edit(photo: upload(jpeg + ("\0".b * 5.megabytes)))
      expect(body["errors"]).to eq(["Photo must be 5 MB or smaller"])
      expect(BakedGoodPhoto.find_by!(baked_good_id: good.id).data.b).to eq(jpeg)
    end

    it "keeps the old photo when another field is invalid" do
      edit(photo: upload(jpeg))
      edit(name: "", photo: upload(jpeg + "new".b))
      expect(response).to have_http_status(:unprocessable_entity)
      expect(BakedGoodPhoto.find_by!(baked_good_id: good.id).data.b).to eq(jpeg)
    end
  end

  describe "who can edit" do
    it "isn't customers" do
      login(customer)
      edit(price: "1", photo: upload(jpeg))
      expect(response).to have_http_status(:forbidden)
      expect(good.reload).to have_attributes(price: 5, image: "/image/Cookie.jpeg")
      expect(BakedGoodPhoto.count).to eq(0)
    end

    it "isn't logged-out visitors" do
      edit(price: "1")
      expect(response).to have_http_status(:unauthorized)
      expect(good.reload.price).to eq(5)
    end

    it "404s for a listing that isn't there" do
      login(admin)
      patch "/baked_goods/0", params: { price: "9" }
      expect(response).to have_http_status(:not_found)
    end
  end

  # Nothing here talks to Stripe.
  describe "money, when a price changes" do
    let!(:pie) { BakedGood.create!(category: "cookies", name: "Pie", price: 20, description: "Flaky", image: "/image/Pie.jpeg") }
    let(:details) { { name: "Cust", email: "cust@example.com", pickup_date: (Date.current + 5).to_s, fulfillment: "pickup" } }

    before do
      allow(StripePayments).to receive(:ensure_configured!)
      @sessions = []
      allow(Stripe::Checkout::Session).to receive(:create) do |args|
        @sessions << args
        double(id: "cs_test_#{@sessions.size}", url: "https://stripe.test/#{@sessions.size}")
      end
      allow(Stripe::Checkout::Session).to receive(:expire)
      allow(Stripe::Refund).to receive(:create).and_return(double(id: "re_test"))
      CartItem.create!(user: customer, baked_good: good, quantity: 2)
      login(customer)
    end

    def place(expected = nil)
      post "/orders", params: details.merge(expected_subtotal: expected).compact, as: :json
    end

    def pay(number)
      StripePayments.complete!(double(id: "cs_test_#{number}", payment_status: "paid", payment_intent: "pi_#{number}"))
    end

    def paid_order
      place
      pay(1)
      Order.last
    end

    def items(order, lines, expected = nil)
      patch "/orders/#{order.id}/items",
        params: { items: lines.map { |g, q| { baked_good_id: g.id, quantity: q } }, expected_subtotal: expected }.compact, as: :json
    end

    it "leaves placed orders at the name and price they were ordered at" do
      order = paid_order
      good.update!(name: "Big Cookie", price: 8)
      items(order, { good => 3 })
      pay(2)
      expect(order.order_items.reload.map { |i| [i.name, i.price, i.quantity] }).to eq([["Cookie", 5, 3]])
      expect(order.reload.total).to eq(15)
      expect(order.paid_cents).to eq(1500)
    end

    it "saves an added item at the price that was paid, if it changes while they're on Stripe" do
      order = paid_order
      items(order, { good => 2, pie => 1 })
      expect(@sessions.last[:line_items].first[:price_data][:unit_amount]).to eq(2000)
      pie.update!(name: "Deluxe Pie", price: 35)
      pay(2)
      order.reload
      expect(order.order_items.find_by(baked_good: pie)).to have_attributes(name: "Pie", price: 20)
      expect(order.total * 100).to eq(order.paid_cents)
    end

    it "still completes top-ups started before prices were saved with them" do
      order = paid_order
      items(order, { good => 2, pie => 1 })
      order.payments.pending.last.update!(pending_items: [{ baked_good_id: pie.id, quantity: 1 }, { baked_good_id: good.id, quantity: 2 }])
      pay(2)
      expect(order.reload.total).to eq(30)
    end

    it "ignores prices sent by the customer" do
      order = paid_order
      patch "/orders/#{order.id}/items", as: :json,
        params: { items: [{ baked_good_id: good.id, quantity: 2 }, { baked_good_id: pie.id, quantity: 1, price: 1, name: "Free pie" }] }
      pay(2)
      expect(order.order_items.reload.find_by(baked_good: pie)).to have_attributes(name: "Pie", price: 20)
    end

    it "won't start checkout at a different total from the one the customer saw" do
      good.update!(price: 8)
      expect { place(10) }.not_to change { Order.count }
      expect(response).to have_http_status(:conflict)
      expect(body).to include("price_changed" => true)
      expect(@sessions).to be_empty
    end

    it "checks out once they've seen the new total" do
      good.update!(price: 8)
      place(16)
      expect(response).to have_http_status(:created)
      expect(@sessions.last[:line_items].first[:price_data][:unit_amount]).to eq(800)
    end

    it "won't change an order at a different total from the one the customer saw" do
      order = paid_order
      pie.update!(price: 35)
      items(order, { good => 2, pie => 1 }, 30)
      expect(response).to have_http_status(:conflict)
      expect(body).to include("price_changed" => true)
      expect(order.order_items.reload.size).to eq(1)
      expect(@sessions.size).to eq(1)
    end

    it "won't refund a different amount from the one the customer saw" do
      order = paid_order
      pie.update!(price: 2)
      items(order, { pie => 1 }, 8)
      expect(response).to have_http_status(:conflict)
      expect(Stripe::Refund).not_to have_received(:create)
    end
  end
end
