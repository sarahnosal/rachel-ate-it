require 'rails_helper'

RSpec.describe "Privacy of custom items and uploads", type: :request do
  let!(:admin) { User.create!(username: "boss", name: "Rachel", password: "pw", admin: true) }
  let!(:customer) { User.create!(username: "cust", name: "Pat", password: "pw") }
  let!(:other) { User.create!(username: "other", name: "Sam", password: "pw") }
  let!(:item) do
    conversation = Conversation.start!(customer, subject: "s", body: "b")
    conversation.offer_custom_item!(admin, name: "Secret cake", description: "d", price: 90, quantity: 1).custom_item
  end

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  def add_photo(baked_good)
    BakedGoodPhoto.create!(baked_good: baked_good, data: "bytes", byte_size: 5, content_type: "image/png")
  end

  def start_conversation(user)
    login(user)
    post "/conversations", params: { subject: "hi", body: "x", baked_good_id: item.id }, as: :json
  end

  it "won't start a conversation about someone else's custom item" do
    start_conversation(other)
    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.body).not_to include("Secret cake")
  end

  it "lets the customer start a conversation about their own" do
    start_conversation(customer)
    expect(response).to have_http_status(:created)
  end

  it "shows a custom item's photo only to its customer and Rachel" do
    add_photo(item)

    get "/baked_goods/#{item.id}/photo"
    expect(response).to have_http_status(:not_found)
    login(other)
    get "/baked_goods/#{item.id}/photo"
    expect(response).to have_http_status(:not_found)

    [customer, admin].each do |user|
      login(user)
      get "/baked_goods/#{item.id}/photo"
      expect(response).to have_http_status(:ok)
      expect(response.headers["Cache-Control"]).to include("private")
    end
  end

  it "keeps menu photos public" do
    cake = BakedGood.create!(category: "cake", name: "Cake", price: 50, description: "d", image: "/i.jpg")
    add_photo(cake)
    get "/baked_goods/#{cake.id}/photo"
    expect(response).to have_http_status(:ok)
    expect(response.headers["Cache-Control"]).to include("public")
  end

  it "judges a blog photo by its bytes, not its name" do
    upload = double(read: "not an image", original_filename: "x.jpg")
    photo = BlogPhoto.from_upload(upload)
    photo.validate
    expect(photo.errors[:content_type]).to be_present
  end
end
