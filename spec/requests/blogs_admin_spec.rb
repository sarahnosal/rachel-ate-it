require 'rails_helper'

RSpec.describe "Adding blog posts", type: :request do
  let!(:admin) { User.create!(username: "boss", name: "Boss", password: "pw", admin: true) }
  let!(:customer) { User.create!(username: "cust", name: "Cust", password: "pw") }
  let(:photo) { fixture_file_upload("cookie.jpeg", "image/jpeg") }
  let(:fields) { { name: "Birria Tacos", restaurant: "Taqueria", description: "Dip them!", post: "First paragraph.\n\nSecond paragraph." } }

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  def body
    JSON.parse(response.body)
  end

  it "lets the admin publish one with a photo" do
    login(admin)
    post "/blogs", params: fields.merge(photo: photo)
    expect(response).to have_http_status(:created)
    created = body
    expect(created).to include(fields.stringify_keys)
    expect(created["image"]).to start_with("/blogs/#{created["id"]}/photo?v=")

    get "/blogs"
    expect(body.map { |b| b["image"] }).to eq([created["image"]])

    # The photo is served from the database, even to logged-out visitors.
    delete "/logout"
    get created["image"]
    expect(response).to have_http_status(:ok)
    expect(response.media_type).to eq("image/jpeg")
    expect(response.body.bytesize).to eq(File.size(file_fixture("cookie.jpeg")))
    expect(response.headers["Cache-Control"]).to match(/public/).and match(/max-age=3155\d{4}/)
  end

  it "requires a photo, name, restaurant, description and post" do
    login(admin)
    post "/blogs", params: { name: "", restaurant: "", description: "", post: "" }
    expect(response).to have_http_status(:unprocessable_entity)
    expect(body["errors"]).to include(
      "Name can't be blank", "Restaurant can't be blank", "Description can't be blank", "Post can't be blank", "Photo is required")
  end

  it "limits the name and restaurant to 100 characters" do
    login(admin)
    post "/blogs", params: fields.merge(name: "n" * 101, restaurant: "r" * 101, photo: photo)
    expect(response).to have_http_status(:unprocessable_entity)
    expect(body["errors"]).to include(
      "Name is too long (maximum is 100 characters)", "Restaurant is too long (maximum is 100 characters)")
  end

  it "rejects files that aren't images" do
    login(admin)
    post "/blogs", params: fields.merge(photo: fixture_file_upload("notes.txt", "image/jpeg"))
    expect(response).to have_http_status(:unprocessable_entity)
    expect(body["errors"]).to include("Photo must be a JPEG, PNG, WebP or GIF image")
    expect(Blog.count).to eq(0)
  end

  it "rejects photos over 5 MB" do
    login(admin)
    big = Tempfile.new(["big", ".jpg"])
    big.binmode
    big.write(File.binread(file_fixture("cookie.jpeg")) + ("\0" * 5.megabytes))
    big.rewind
    post "/blogs", params: fields.merge(photo: Rack::Test::UploadedFile.new(big.path, "image/jpeg"))
    expect(response).to have_http_status(:unprocessable_entity)
    expect(body["errors"]).to include("Photo must be 5 MB or smaller")
  ensure
    big&.close!
  end

  it "doesn't accept an image URL in place of an upload" do
    login(admin)
    post "/blogs", params: fields.merge(image: "https://example.com/x.jpg", photo: "not a file")
    expect(response).to have_http_status(:unprocessable_entity)
    expect(Blog.count).to eq(0)
  end

  it "won't let customers publish" do
    login(customer)
    post "/blogs", params: fields.merge(photo: photo)
    expect(response).to have_http_status(:forbidden)
    expect(Blog.count).to eq(0)
  end

  it "won't let logged-out visitors publish" do
    post "/blogs", params: fields.merge(photo: photo)
    expect(response).to have_http_status(:unauthorized)
    expect(Blog.count).to eq(0)
  end

  it "shows the uploaded photo next to comments on the post" do
    login(admin)
    post "/blogs", params: fields.merge(photo: photo)
    created = body
    login(customer)
    post "/comments", params: { comment: { blog_id: created["id"], user_id: customer.id, bcomment: "Yum" } }
    expect(response).to have_http_status(:created)
    expect(body["image"]).to eq(created["image"])
  end

  it "still serves the bundled picture path for original posts" do
    blog = Blog.create!(fields.merge(image: "/image/Donuts.jpeg"))
    login(customer)
    get "/blogs/#{blog.id}"
    expect(body["image"]).to eq("/image/Donuts.jpeg")
  end
end
