require 'rails_helper'

RSpec.describe "Who can see and change what", type: :request do
  let!(:author) { User.create!(username: "author_login", name: "Sam", password: "pw", admin: true) }
  # Same display name on purpose: ownership must go by account, never by name.
  let!(:other) { User.create!(username: "other_login", name: "Sam", password: "pw") }
  let!(:good) { BakedGood.create!(category: "cookies", name: "Cookie", price: 5, description: "Chewy", image: "/image/Cookie.jpeg") }
  let!(:other_good) { BakedGood.create!(category: "cookies", name: "Cake", price: 50, description: "Tall", image: "/image/BdayCake.jpeg") }
  let!(:blog) { Blog.create!(name: "Donuts", restaurant: "Duck", description: "Fresh", post: "So good", image: "/image/Donuts.jpeg") }
  let!(:other_blog) { Blog.create!(name: "Tacos", restaurant: "Stand", description: "Hot", post: "Yum", image: "/image/Tacos.png") }

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  def body
    JSON.parse(response.body)
  end

  describe "reviews" do
    let!(:review) { Review.create!(user: author, baked_good: good, score: 5, comment: "Mine") }

    # The client sends unwrapped JSON, so these do too.
    it "lets the author edit the score and comment separately" do
      login(author)
      patch "/reviews/#{review.id}", params: { score: 3 }, as: :json
      expect(response).to have_http_status(:ok)
      patch "/reviews/#{review.id}", params: { comment: "Edited" }, as: :json
      expect(response).to have_http_status(:ok)
      expect(review.reload).to have_attributes(score: 3, comment: "Edited")
    end

    it "lets the author delete it" do
      login(author)
      delete "/reviews/#{review.id}"
      expect(response).to have_http_status(:no_content)
      expect(Review.exists?(review.id)).to be(false)
    end

    ["/reviews/%{id}", "/baked_goods/%{parent}/reviews/%{id}"].each do |path|
      %i[patch put].each do |verb|
        it "won't let someone else #{verb} #{path}" do
          login(other)
          send(verb, format(path, id: review.id, parent: good.id), params: { comment: "Hacked" }, as: :json)
          expect(response).to have_http_status(:not_found)
          expect(body).to eq("errors" => ["Not found"])
          expect(review.reload.comment).to eq("Mine")
        end
      end
    end

    it "won't let someone else delete it" do
      login(other)
      delete "/reviews/#{review.id}"
      expect(response).to have_http_status(:not_found)
      expect(body).to eq("errors" => ["Not found"])
      expect(Review.exists?(review.id)).to be(true)
    end

    it "won't let the admin edit a customer's" do
      theirs = Review.create!(user: other, baked_good: good, score: 4, comment: "Customer's")
      login(author)
      patch "/reviews/#{theirs.id}", params: { comment: "Hacked" }, as: :json
      expect(response).to have_http_status(:not_found)
      expect(theirs.reload.comment).to eq("Customer's")
    end

    it "returns 404 for one that doesn't exist" do
      login(author)
      patch "/reviews/0", params: { comment: "Hi" }, as: :json
      expect(response).to have_http_status(:not_found)
    end

    it "can't be given another author or moved to another baked good" do
      login(author)
      patch "/reviews/#{review.id}", params: { review: { comment: "Edited", user_id: other.id, baked_good_id: other_good.id } }, as: :json
      expect(response).to have_http_status(:ok)
      expect(review.reload).to have_attributes(comment: "Edited", user_id: author.id, baked_good_id: good.id)
    end

    it "is always created as the logged-in user" do
      login(other)
      post "/reviews", params: { review: { baked_good_id: good.id, user_id: author.id, score: 1, comment: "New" } }, as: :json
      expect(response).to have_http_status(:created)
      expect(body["user_id"]).to eq(other.id)
    end

    it "can't be changed while logged out" do
      patch "/reviews/#{review.id}", params: { comment: "Hacked" }, as: :json
      expect(response).to have_http_status(:unauthorized)
      expect(review.reload.comment).to eq("Mine")
    end

    it "can't be read while logged out" do
      ["/reviews", "/reviews/#{review.id}", "/baked_goods/#{good.id}/reviews"].each do |path|
        get path
        expect(response).to have_http_status(:unauthorized), path
      end
    end
  end

  describe "comments" do
    let!(:comment) { Comment.create!(user: author, blog: blog, bcomment: "Mine") }

    it "lets the author edit it" do
      login(author)
      patch "/comments/#{comment.id}", params: { bcomment: "Edited" }, as: :json
      expect(response).to have_http_status(:ok)
      expect(comment.reload.bcomment).to eq("Edited")
    end

    it "lets the author delete it" do
      login(author)
      delete "/comments/#{comment.id}"
      expect(response).to have_http_status(:no_content)
      expect(Comment.exists?(comment.id)).to be(false)
    end

    ["/comments/%{id}", "/blogs/%{parent}/comments/%{id}"].each do |path|
      %i[patch put].each do |verb|
        it "won't let someone else #{verb} #{path}" do
          login(other)
          send(verb, format(path, id: comment.id, parent: blog.id), params: { bcomment: "Hacked" }, as: :json)
          expect(response).to have_http_status(:not_found)
          expect(body).to eq("errors" => ["Not found"])
          expect(comment.reload.bcomment).to eq("Mine")
        end
      end
    end

    it "won't let someone else delete it" do
      login(other)
      delete "/comments/#{comment.id}"
      expect(response).to have_http_status(:not_found)
      expect(body).to eq("errors" => ["Not found"])
      expect(Comment.exists?(comment.id)).to be(true)
    end

    it "won't let the admin edit a customer's" do
      theirs = Comment.create!(user: other, blog: blog, bcomment: "Customer's")
      login(author)
      patch "/comments/#{theirs.id}", params: { bcomment: "Hacked" }, as: :json
      expect(response).to have_http_status(:not_found)
      expect(theirs.reload.bcomment).to eq("Customer's")
    end

    it "returns 404 for one that doesn't exist" do
      login(author)
      patch "/comments/0", params: { bcomment: "Hi" }, as: :json
      expect(response).to have_http_status(:not_found)
    end

    it "can't be given another author or moved to another post" do
      login(author)
      patch "/comments/#{comment.id}", params: { comment: { bcomment: "Edited", user_id: other.id, blog_id: other_blog.id } }, as: :json
      expect(response).to have_http_status(:ok)
      expect(comment.reload).to have_attributes(bcomment: "Edited", user_id: author.id, blog_id: blog.id)
    end

    it "is always created as the logged-in user" do
      login(other)
      post "/comments", params: { comment: { blog_id: blog.id, user_id: author.id, bcomment: "New" } }, as: :json
      expect(response).to have_http_status(:created)
      expect(body["user_id"]).to eq(other.id)
    end

    it "can't be changed while logged out" do
      patch "/comments/#{comment.id}", params: { bcomment: "Hacked" }, as: :json
      expect(response).to have_http_status(:unauthorized)
      expect(comment.reload.bcomment).to eq("Mine")
    end

    it "can't be read while logged out" do
      ["/comments", "/comments/#{comment.id}", "/blogs/#{blog.id}/comments"].each do |path|
        get path
        expect(response).to have_http_status(:unauthorized), path
      end
    end
  end

  describe "accounts" do
    before do
      Review.create!(user: author, baked_good: good, score: 5, comment: "Great")
      Comment.create!(user: author, blog: blog, bcomment: "Great")
    end

    it "has no user list" do
      expect(Rails.application.routes.routes.map { |r| "#{r.verb} #{r.path.spec}" })
        .not_to include("GET /users(.:format)", "DELETE /users/:id(.:format)")
    end

    it "doesn't show other people's usernames or admin flag to customers" do
      login(other)
      ["/blogs", "/blogs/#{blog.id}", "/baked_goods", "/baked_goods/#{good.id}", "/reviews", "/comments", "/me"].each do |path|
        get path
        expect(response.body).not_to include(author.username), path
        expect(response.body).not_to include('"admin":true'), path
      end
    end

    it "still shows authors' names and ids on reviews and comments" do
      login(other)
      get "/baked_goods/#{good.id}"
      expect(body["reviews"].first).to include("user" => "Sam", "user_id" => author.id)
      get "/blogs/#{blog.id}"
      expect(body["comments"].first).to include("user" => "Sam", "user_id" => author.id)
    end

    ["/users", "/signup"].each do |path|
      it "still lets people sign up at #{path}, never as admin" do
        post path, params: { username: "newbie", name: "New", password: "pw", password_confirmation: "pw", admin: true }, as: :json
        expect(response).to have_http_status(:created)
        expect(body).to include("username" => "newbie", "admin" => false)
      end
    end
  end
end
