# Stripe keys come from the environment. In development they're read from .env
# (see .env.example). Only test-mode keys are allowed outside production.
Stripe.api_key = ENV["STRIPE_SECRET_KEY"]

if Stripe.api_key.to_s.start_with?("sk_live_") && !Rails.env.production?
  raise "A live Stripe key is set in #{Rails.env}. Use a test key (sk_test_...) outside production."
end

# APP_URL wins when set (your own domain). On Render, RENDER_EXTERNAL_URL is the
# site's onrender.com address, which Render sets by itself.
Rails.application.config.x.app_url = ENV["APP_URL"].presence || ENV["RENDER_EXTERNAL_URL"].presence || "http://localhost:4000"
