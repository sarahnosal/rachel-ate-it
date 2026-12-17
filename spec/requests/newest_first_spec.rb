require 'rails_helper'

RSpec.describe "Newest-first reviews and comments", type: :request do
  let!(:user) { User.create!(username: "poster", name: "Sam", password: "pw") }
  let!(:good) { BakedGood.create!(category: "cookies", name: "Cookie", price: 5, description: "Chewy", image: "/image/Cookie.jpeg") }
  let!(:blog) { Blog.create!(name: "Donuts", restaurant: "Duck", description: "Fresh", post: "So good", image: "/image/Donuts.jpeg") }

  before { post "/login", params: { username: user.username, password: "pw" } }

  def body
    JSON.parse(response.body)
  end

  def add_review(posted)
    Review.create!(user: user, baked_good: good, score: 4, comment: "Yum", created_at: posted)
  end

  def add_comment(posted)
    Comment.create!(user: user, blog: blog, bcomment: "Yum", created_at: posted)
  end

  # Every response that carries a list: the item's page, the menu or blog list, the Account page, and the user.
  { review: ["reviews", "baked_goods", { score: 2 }],
    comment: ["comments", "blogs", { bcomment: "Edited" }] }.each do |kind, (list, parents, edit)|
    describe list do
      let(:parent) { kind == :review ? good : blog }

      def ids(records)
        records.map { |r| r["id"] }
      end

      define_method(:expect_order) do |expected|
        get "/#{parents}/#{parent.id}"
        expect(ids(body[list])).to eq(expected)
        get "/#{parents}"
        expect(ids(body.first[list])).to eq(expected)
        get "/#{list}"
        expect(ids(body)).to eq(expected)
        get "/me"
        expect(ids(body[list])).to eq(expected)
      end

      it "lists by when they were posted, newest first" do
        # inserted out of order, so neither id nor storage order gives the answer
        middle, newest, oldest = [2, 1, 3].map { |days| send("add_#{kind}", days.days.ago) }
        expect_order([newest, middle, oldest].map(&:id))
      end

      it "keeps an edited one in its place" do
        oldest, middle, newest = [3, 2, 1].map { |days| send("add_#{kind}", days.days.ago) }
        patch "/#{list}/#{middle.id}", params: edit, as: :json
        expect(response).to have_http_status(:ok)
        expect_order([newest, middle, oldest].map(&:id))
      end

      it "puts the later one first when the times are identical" do
        time = 1.day.ago
        first, second = Array.new(2) { send("add_#{kind}", time) }
        expect_order([second, first].map(&:id))
      end
    end
  end
end
