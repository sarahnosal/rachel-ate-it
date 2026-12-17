require 'rails_helper'

RSpec.describe "Browsing without an account", type: :request do
  let!(:owner) { User.create!(username: "shop_login", name: "Rachel", password: "pw", admin: true) }
  let!(:customer) { User.create!(username: "customer_login", name: "Ann", password: "pw") }
  let!(:good) { BakedGood.create!(category: "cookies", name: "Cookie", price: 5, description: "Chewy", image: "/image/Cookie.jpeg") }
  let!(:blog) { Blog.create!(name: "Donuts", restaurant: "Duck", description: "Fresh", post: "So good", image: "/image/Donuts.jpeg") }
  let!(:review) { Review.create!(user: customer, baked_good: good, score: 5, comment: "Great") }
  let!(:comment) { Comment.create!(user: customer, blog: blog, bcomment: "Yum") }

  before do
    review.replies.create!(user: owner, body: "Thanks")
    comment.replies.create!(user: owner, body: "Agreed")
  end

  def body
    JSON.parse(response.body)
  end

  it "shows the menu and an item's reviews and replies" do
    get "/baked_goods"
    expect(response).to have_http_status(:ok)
    expect(body.first).to include("name" => "Cookie")

    get "/baked_goods/#{good.id}"
    expect(response).to have_http_status(:ok)
    expect(body["reviews"].first).to include("user" => "Ann", "comment" => "Great")
    expect(body["reviews"].first["replies"].first).to include("user" => "Rachel", "body" => "Thanks")
  end

  it "shows the blog and a post's comments and replies" do
    get "/blogs"
    expect(response).to have_http_status(:ok)
    expect(body.first).to include("name" => "Donuts")

    get "/blogs/#{blog.id}"
    expect(response).to have_http_status(:ok)
    expect(body["comments"].first).to include("user" => "Ann", "bcomment" => "Yum")
    expect(body["comments"].first["replies"].first).to include("user" => "Rachel", "body" => "Agreed")
  end

  it "doesn't reveal anyone's username, password or admin flag" do
    ["/baked_goods", "/baked_goods/#{good.id}", "/blogs", "/blogs/#{blog.id}"].each do |path|
      get path
      expect(response).to have_http_status(:ok), path
      [owner.username, customer.username, "password", '"admin"'].each do |secret|
        expect(response.body).not_to include(secret), "#{path} shows #{secret}"
      end
    end
  end

  it "needs a login to add to the cart, review, comment or reply" do
    {
      "/cart_items" => { baked_good_id: good.id },
      "/reviews" => { review: { baked_good_id: good.id, score: 4, comment: "Hi" } },
      "/comments" => { comment: { blog_id: blog.id, bcomment: "Hi" } },
      "/reviews/#{review.id}/replies" => { reply: { body: "Hi" } },
      "/comments/#{comment.id}/replies" => { reply: { body: "Hi" } },
    }.each do |path, params|
      expect { post path, params: params, as: :json }
        .not_to change { [CartItem.count, Review.count, Comment.count, Reply.count] }
      expect(response).to have_http_status(:unauthorized), path
    end
  end

  it "keeps carts, orders and accounts private" do
    ["/cart_items", "/orders", "/me", "/admin/orders", "/admin/checkouts"].each do |path|
      get path
      expect(response).to have_http_status(:unauthorized), path
    end
  end
end
