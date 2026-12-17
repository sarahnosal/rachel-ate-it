require 'rails_helper'

# Clicking Log Out also changes the page, which fires the header's
# unread-message check with the old login cookie. That response must not put
# the login back after the logout cleared it.
RSpec.describe "Logging out while another request is in flight", type: :request do
  let!(:admin) { User.create!(username: "boss", name: "Rachel", password: "pw", admin: true) }

  def session_cookie
    response.headers["Set-Cookie"].to_s.split(";").first
  end

  it "stays logged out when a GET sent with the old cookie finishes after the logout" do
    post "/login", params: { username: "boss", password: "pw" }
    old_cookie = session_cookie
    expect(old_cookie).to be_present

    delete "/logout"
    expect(response).to have_http_status(:no_content)

    # The request that left at the same moment as the logout, still carrying the old cookie.
    get "/conversations/unread_count", headers: { "Cookie" => old_cookie }
    expect(response).to have_http_status(:ok)
    expect(response.headers["Set-Cookie"]).to be_blank

    get "/me"
    expect(response).to have_http_status(:unauthorized)
  end

  it "still sets the cookie when logging in and clears it when logging out" do
    post "/login", params: { username: "boss", password: "pw" }
    expect(response.headers["Set-Cookie"]).to be_present
    get "/me"
    expect(response).to have_http_status(:created).or have_http_status(:ok)

    delete "/logout"
    expect(response.headers["Set-Cookie"]).to be_present
    get "/me"
    expect(response).to have_http_status(:unauthorized)
  end
end
