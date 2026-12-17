require 'rails_helper'

RSpec.describe "Owner badge", type: :request do
  let!(:owner) { User.create!(username: "shop_login", name: "Rachel", password: "pw", admin: true) }
  let!(:impostor) { User.create!(username: "not_the_owner", name: "Rachel", password: "pw") }
  let!(:good) { BakedGood.create!(category: "cookies", name: "Cookie", price: 5, description: "Chewy", image: "/image/Cookie.jpeg") }
  let!(:blog) { Blog.create!(name: "Donuts", restaurant: "Duck", description: "Fresh", post: "So good", image: "/image/Donuts.jpeg") }

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  def body
    JSON.parse(response.body)
  end

  def owner_flags(records)
    records.map { |r| [r["user_id"], r["by_owner"]] }.to_h
  end

  it "marks only the owner's reviews, not a namesake's" do
    [owner, impostor].each { |u| Review.create!(user: u, baked_good: good, score: 5, comment: "Yum") }
    login(impostor)
    expected = { owner.id => true, impostor.id => false }
    get "/baked_goods/#{good.id}"
    expect(owner_flags(body["reviews"])).to eq(expected)
    get "/reviews"
    expect(owner_flags(body)).to eq(expected)
  end

  it "marks only the owner's comments, not a namesake's" do
    [owner, impostor].each { |u| Comment.create!(user: u, blog: blog, bcomment: "Yum") }
    login(impostor)
    expected = { owner.id => true, impostor.id => false }
    get "/blogs/#{blog.id}"
    expect(owner_flags(body["comments"])).to eq(expected)
    get "/comments"
    expect(owner_flags(body)).to eq(expected)
  end

  it "marks a new or edited review straight away" do
    login(owner)
    post "/reviews", params: { review: { baked_good_id: good.id, score: 5, comment: "Mine" } }, as: :json
    expect(body["by_owner"]).to be(true)
    patch "/reviews/#{body["id"]}", params: { comment: "Edited" }, as: :json
    expect(body["by_owner"]).to be(true)
  end

  it "marks a new or edited comment straight away" do
    login(owner)
    post "/comments", params: { comment: { blog_id: blog.id, bcomment: "Mine" } }, as: :json
    expect(body["by_owner"]).to be(true)
    patch "/comments/#{body["id"]}", params: { bcomment: "Edited" }, as: :json
    expect(body["by_owner"]).to be(true)
  end

  it "can't be claimed in a request" do
    login(impostor)
    post "/comments", params: { comment: { blog_id: blog.id, bcomment: "It's me", by_owner: true, user_id: owner.id } }, as: :json
    expect(body["by_owner"]).to be(false)
    post "/reviews", params: { review: { baked_good_id: good.id, score: 1, comment: "It's me", by_owner: true, user_id: owner.id } }, as: :json
    expect(body["by_owner"]).to be(false)
  end
end
