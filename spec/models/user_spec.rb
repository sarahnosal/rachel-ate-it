require 'rails_helper'

RSpec.describe User, type: :model do
  describe "reserved usernames" do
    ["admin", "Admin", " ADMIN ", "administrator"].each do |name|
      it "won't create an account named #{name.inspect}" do
        user = User.new(username: name, name: "Someone", password: "pw")
        expect(user).not_to be_valid
        expect(user.errors[:username]).to include("isn't available")
      end
    end

    it "allows ordinary usernames" do
      expect(User.new(username: "admiral", name: "Someone", password: "pw")).to be_valid
    end

    it "keeps an existing admin account valid" do
      rachel = User.new(username: "admin", name: "Rachel", password: "pw", admin: true)
      rachel.save!(validate: false)
      expect(rachel.reload.update(name: "Rachel S")).to be(true)
    end
  end
end
