require 'rails_helper'

RSpec.describe "Users", type: :request do
  describe "GET /index" do
    pending "add some examples (or delete) #{__FILE__}"
  end
end

RSpec.describe "Signing up", type: :request do
  it "refuses the admin username" do
    post "/signup", params: { username: "Admin", name: "Imposter", password: "pw", password_confirmation: "pw" }
    expect(response).to have_http_status(:unprocessable_entity)
    expect(JSON.parse(response.body)["errors"]).to include("Username isn't available")
    expect(User.exists?(username: "admin")).to be(false)
  end
end
