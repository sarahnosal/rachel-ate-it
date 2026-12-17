require 'rails_helper'

RSpec.describe "Adding baked goods", type: :request do
  let!(:admin) { User.create!(username: "boss", name: "Boss", password: "pw", admin: true) }
  let!(:customer) { User.create!(username: "cust", name: "Cust", password: "pw") }
  let(:photo) { fixture_file_upload("cookie.jpeg", "image/jpeg") }

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  it "lets the admin add one with a photo" do
    login(admin)
    post "/baked_goods", params: { name: "Snickerdoodles", price: "18", description: "Cinnamon sugar!", photo: photo }
    expect(response).to have_http_status(:created)
    body = JSON.parse(response.body)
    expect(body).to include("name" => "Snickerdoodles", "price" => 18, "description" => "Cinnamon sugar!")
    expect(body["image"]).to start_with("/baked_goods/#{body["id"]}/photo?v=")
    expect(BakedGood.find(body["id"]).photo.content_type).to eq("image/jpeg")

    # The photo is served from the database, even to logged-out visitors.
    delete "/logout"
    get body["image"]
    expect(response).to have_http_status(:ok)
    expect(response.media_type).to eq("image/jpeg")
    expect(response.body.bytesize).to eq(File.size(file_fixture("cookie.jpeg")))
    expect(response.headers["Cache-Control"]).to match(/public/).and match(/max-age=3155\d{4}/)
  end

  it "rejects photos over 5 MB" do
    login(admin)
    big = Tempfile.new(["big", ".jpg"])
    big.binmode
    big.write(File.binread(file_fixture("cookie.jpeg")) + ("\0" * 5.megabytes))
    big.rewind
    post "/baked_goods", params: { name: "X", price: "5", description: "Y", photo: Rack::Test::UploadedFile.new(big.path, "image/jpeg") }
    expect(response).to have_http_status(:unprocessable_entity)
    expect(JSON.parse(response.body)["errors"]).to include("Photo must be 5 MB or smaller")
  ensure
    big&.close!
  end

  it "requires a photo, name, price and description" do
    login(admin)
    post "/baked_goods", params: { name: "", price: "0", description: "" }
    expect(response).to have_http_status(:unprocessable_entity)
    expect(JSON.parse(response.body)["errors"]).to include(
      "Name can't be blank", "Price must be greater than 0", "Description can't be blank", "Photo is required")
  end

  it "rejects files that aren't images" do
    login(admin)
    post "/baked_goods", params: { name: "X", price: "5", description: "Y", photo: fixture_file_upload("notes.txt", "image/jpeg") }
    expect(response).to have_http_status(:unprocessable_entity)
    expect(JSON.parse(response.body)["errors"]).to include("Photo must be a JPEG, PNG, WebP or GIF image")
    expect(BakedGood.count).to eq(0)
  end

  it "won't let customers add baked goods" do
    login(customer)
    post "/baked_goods", params: { name: "X", price: "5", description: "Y", photo: photo }
    expect(response).to have_http_status(:forbidden)
    expect(BakedGood.count).to eq(0)
  end

  it "shows an uploaded photo in the cart and on reviews" do
    login(admin)
    post "/baked_goods", params: { name: "Pie", price: "12", description: "Flaky", photo: photo }
    created = JSON.parse(response.body)

    login(customer)
    post "/cart_items", params: { baked_good_id: created["id"] }
    expect(JSON.parse(response.body)["image"]).to eq(created["image"])
    get "/cart_items"
    expect(JSON.parse(response.body).first["image"]).to eq(created["image"])

    post "/reviews", params: { review: { baked_good_id: created["id"], user_id: customer.id, score: 5, comment: "Yum" } }
    expect(JSON.parse(response.body)["image"]).to eq(created["image"])
  end

  it "still serves the bundled picture path for original items" do
    bg = BakedGood.create!(name: "Cookie", price: 5, description: "Chewy", image: "/image/Cookie.jpeg")
    login(customer)
    get "/baked_goods/#{bg.id}"
    expect(JSON.parse(response.body)["image"]).to eq("/image/Cookie.jpeg")
  end
end
