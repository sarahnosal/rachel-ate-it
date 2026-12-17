require 'rails_helper'

RSpec.describe SiteSetup do
  let(:out) { StringIO.new }
  let(:env) { { "ADMIN_USERNAME" => "admin", "ADMIN_PASSWORD" => "a long test password" } }

  describe "seeding" do
    it "loads the starting content into an empty database, every baked good included" do
      SiteSetup.run!({}, out: out)

      expect(BakedGood.count).to eq(13)
      expect(Blog.count).to eq(8)
      expect(BakedGood.where(category: nil)).to be_empty
      expect(out.string).to include("seeded 13 baked goods and 8 blog posts")
    end

    it "leaves existing content alone" do
      BakedGood.create!(name: "Only Cake", category: "cake", price: 10, description: "x", image: "/image/BdayCake.jpeg")

      SiteSetup.run!({}, out: out)

      expect(BakedGood.pluck(:name)).to eq(["Only Cake"])
      expect(Blog.count).to eq(0)
      expect(out.string).to include("not seeding")
    end
  end

  describe "the admin account" do
    it "creates it from the environment, even with the reserved username" do
      SiteSetup.run!(env, out: out)

      admin = User.find_by!(username: "admin")
      expect(admin.admin).to be(true)
      expect(admin.name).to eq("Rachel")
      expect(admin.authenticate("a long test password")).to be_truthy
      expect(out.string).to include('created admin account "admin"')
      expect(out.string).not_to include("a long test password")
    end

    it "never changes an existing account" do
      User.create!(username: "admin", name: "Rachel", password: "original", admin: true)

      SiteSetup.run!(env.merge("ADMIN_PASSWORD" => "something else"), out: out)

      expect(User.find_by!(username: "admin").authenticate("original")).to be_truthy
      expect(out.string).to include("left unchanged")
    end

    it "does nothing without a username and password" do
      SiteSetup.run!({ "ADMIN_USERNAME" => "admin" }, out: out)

      expect(User.count).to eq(0)
      expect(out.string).to include("no admin account created")
    end

    it "still keeps ordinary accounts from taking the reserved username" do
      expect(User.new(username: " Admin ", name: "Faker", password: "pw")).not_to be_valid
    end
  end
end
