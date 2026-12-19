require 'rails_helper'

RSpec.describe "Replies", type: :request do
  let!(:author) { User.create!(username: "author", name: "Rachel", password: "pw") }
  let!(:other) { User.create!(username: "other", name: "Rachel", password: "pw") }
  let!(:third) { User.create!(username: "third", name: "Sam", password: "pw") }
  let!(:owner) { User.create!(username: "shop_login", name: "Rachel", password: "pw", admin: true) }
  let!(:good) { BakedGood.create!(category: "cookies", name: "Cookie", price: 5, description: "Chewy", image: "/image/Cookie.jpeg") }
  let!(:blog) { Blog.create!(name: "Donuts", restaurant: "Duck", description: "Fresh", post: "So good", image: "/image/Donuts.jpeg") }

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  def body
    JSON.parse(response.body)
  end

  %w[reviews comments].each do |list|
    describe "to #{list}" do
      def new_parent(list)
        if list == "reviews"
          Review.create!(user: author, baked_good: good, score: 4, comment: "Yum")
        else
          Comment.create!(user: author, blog: blog, bcomment: "Yum")
        end
      end

      let!(:parent) { new_parent(list) }
      let(:replies_url) { "/#{list}/#{parent.id}/replies" }
      let(:page_url) { list == "reviews" ? "/baked_goods/#{good.id}" : "/blogs/#{blog.id}" }

      def send_reply(text = "Agreed", **extra)
        post replies_url, params: { body: text, **extra }, as: :json
      end

      def thread
        get page_url
        (body["reviews"] || body["comments"]).find { |p| p["id"] == parent.id }["replies"]
      end

      it "starts with an empty thread" do
        login(other)
        expect(thread).to eq([])
      end

      it "lets someone reply to another person's" do
        login(other)
        send_reply
        expect(response).to have_http_status(:created)
        expect(body).to include("body" => "Agreed", "user" => "Rachel", "user_id" => other.id, "by_owner" => false)
        expect(thread.map { |r| r["body"] }).to eq(["Agreed"])
      end

      it "doesn't let the author start a thread under their own" do
        login(author)
        expect { send_reply }.not_to change { Reply.count }
        expect(response).to have_http_status(:forbidden)
      end

      it "lets the author answer once someone has replied" do
        login(other)
        send_reply("Question")
        login(author)
        send_reply("Answer")
        expect(response).to have_http_status(:created)
        expect(thread.map { |r| r["body"] }).to eq(%w[Question Answer])
      end

      it "reads oldest first, and an edit keeps its place" do
        login(other)
        first, second = %w[First Second].map { |text| send_reply(text) && body["id"] }
        patch "/replies/#{first}", params: { body: "First, edited" }, as: :json
        expect(thread.map { |r| r["id"] }).to eq([first, second])
      end

      it "rejects a blank reply, with a readable error" do
        login(other)
        expect { send_reply("   ") }.not_to change { Reply.count }
        expect(response).to have_http_status(:unprocessable_entity)
        expect(body["errors"]).to eq(["Reply can't be blank"])
      end

      it "requires a login" do
        expect { send_reply }.not_to change { Reply.count }
        expect(response).to have_http_status(:unauthorized)
      end

      it "404s when replying to something that isn't there" do
        login(other)
        post "/#{list}/0/replies", params: { body: "Hello?" }, as: :json
        expect(response).to have_http_status(:not_found)
      end

      it "ignores a forged author" do
        login(other)
        send_reply("Hi", user_id: owner.id, by_owner: true)
        expect(body).to include("user_id" => other.id, "by_owner" => false)
      end

      it "gives the Owner badge to the owner's replies only" do
        [other, owner].each { |u| login(u); send_reply }
        expect(thread.map { |r| [r["user_id"], r["by_owner"]] }).to eq([[other.id, false], [owner.id, true]])
      end

      it "lets people edit and delete their own" do
        login(other)
        send_reply
        id = body["id"]
        patch "/replies/#{id}", params: { body: "Changed" }, as: :json
        expect(response).to have_http_status(:ok)
        expect(Reply.find(id).body).to eq("Changed")
        delete "/replies/#{id}"
        expect(response).to have_http_status(:no_content)
        expect(Reply.exists?(id)).to be(false)
      end

      it "won't let anyone edit or delete someone else's, a namesake and the post's author included" do
        login(other)
        send_reply
        id = body["id"]
        [author, third].each do |user|
          login(user)
          patch "/replies/#{id}", params: { body: "Hijacked" }, as: :json
          expect(response).to have_http_status(:not_found)
          delete "/replies/#{id}"
          expect(response).to have_http_status(:not_found)
        end
        expect(Reply.find(id).body).to eq("Agreed")
      end

      it "can't be moved or given away by editing" do
        login(other)
        send_reply
        reply = Reply.find(body["id"])
        elsewhere = new_parent(list)
        patch "/replies/#{reply.id}", params: { body: "Edit", user_id: owner.id, "#{list.singularize}_id": elsewhere.id }, as: :json
        expect(reply.reload.user).to eq(other)
        expect(reply.public_send(list.singularize)).to eq(parent)
      end

      it "stays with the post when the post is edited" do
        login(other)
        send_reply
        login(author)
        patch "/#{list}/#{parent.id}", params: (list == "reviews" ? { score: 3 } : { bcomment: "Edited" }), as: :json
        expect(body["replies"].map { |r| r["body"] }).to eq(["Agreed"])
      end

      it "lets replies be replied to, all in the same thread" do
        login(other)
        send_reply("First")
        first_id = body["id"]

        post "/replies/#{first_id}/replies", params: { reply: { body: "Talking to myself" } }, as: :json
        expect(response).to have_http_status(:forbidden)

        login(author)
        post "/replies/#{first_id}/replies", params: { reply: { body: "Second" } }, as: :json
        expect(response).to have_http_status(:created)
        second_id = body["id"]
        expect(body["parent_id"]).to eq(first_id)

        login(other)
        post "/replies/#{second_id}/replies", params: { reply: { body: "Third" } }, as: :json
        expect(response).to have_http_status(:created)
        expect(thread.map { |r| r["body"] }).to eq(%w[First Second Third])

        delete "/replies/#{first_id}"
        expect(thread).to be_empty
      end

      it "goes away with the post it was under" do
        login(other)
        send_reply
        login(author)
        expect { delete "/#{list}/#{parent.id}" }.to change { Reply.count }.from(1).to(0)
        expect(response).to have_http_status(:no_content)
      end

      it "isn't loaded into the menu and blog lists" do
        login(other)
        send_reply
        get(list == "reviews" ? "/baked_goods" : "/blogs")
        expect(body.first[list].first).not_to have_key("replies")
      end
    end
  end

  it "has to be under exactly one review or comment" do
    review = Review.create!(user: author, baked_good: good, score: 4, comment: "Yum")
    comment = Comment.create!(user: author, blog: blog, bcomment: "Yum")
    [{}, { review_id: review.id, comment_id: comment.id }].each do |parents|
      expect { Reply.transaction(requires_new: true) { Reply.create!(user: other, body: "Hi", **parents) } }
        .to raise_error(ActiveRecord::StatementInvalid)
    end
  end
end
