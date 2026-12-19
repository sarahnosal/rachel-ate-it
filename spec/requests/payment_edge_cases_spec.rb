require 'rails_helper'

RSpec.describe "Payment edge cases", type: :request do
  let!(:admin) { User.create!(username: "boss", name: "Rachel", password: "pw", admin: true) }
  let!(:customer) { User.create!(username: "cust", name: "Pat", password: "pw") }
  let!(:cake) { BakedGood.create!(category: "cake", name: "Cake", price: 50, description: "d", image: "/i.jpg") }
  let!(:pie) { BakedGood.create!(category: "cake", name: "Pie", price: 20, description: "d", image: "/i.jpg") }
  let(:attrs) { { name: "Pat", email: "p@example.com", fulfillment: "pickup", pickup_date: Date.current + 3 } }
  let(:paid_sessions) { [] }

  before do
    count = 0
    allow(Stripe).to receive(:api_key).and_return("sk_test_x")
    allow(Stripe::Checkout::Session).to receive(:create) { count += 1; double(id: "cs_#{count}", url: "u") }
    # Like Stripe, refuse to expire a session that has been paid.
    allow(Stripe::Checkout::Session).to receive(:expire) do |id|
      raise Stripe::InvalidRequestError.new("already complete", "id") if paid_sessions.include?(id)
    end
    allow(Stripe::Checkout::Session).to receive(:retrieve) { |id| session(id) }
    allow(Stripe::Refund).to receive(:create) { count += 1; double(id: "re_#{count}") }
  end

  def session(id)
    double(id: id, status: "complete", payment_status: "paid", payment_intent: "pi_#{id}")
  end

  # The customer pays on Stripe; we haven't heard about it yet.
  def pay_on_stripe(id)
    paid_sessions << id
    id
  end

  def record(id)
    StripePayments.complete!(session(pay_on_stripe(id)))
  end

  def login(user)
    post "/login", params: { username: user.username, password: "pw" }
  end

  def checkout
    order = Order.place_from_cart!(customer, attrs)
    StripePayments.start_order_checkout!(order)
    [order, order.payments.last.stripe_checkout_session_id]
  end

  def paid_order(quantity = 1)
    customer.cart_items.create!(baked_good: cake, quantity: quantity)
    order, id = checkout
    record(id)
    order.reload
  end

  def top_up(order)
    order.change_items!([{ baked_good_id: cake.id, quantity: 2 }, { baked_good_id: pie.id, quantity: 1 }])
    order.payments.pending.last.stripe_checkout_session_id
  end

  def custom_item
    conversation = Conversation.start!(customer, subject: "s", body: "b")
    conversation.offer_custom_item!(admin, name: "Special", description: "d", price: 90, quantity: 1).custom_item
  end

  it "refunds the second of two checkouts that were both paid" do
    customer.cart_items.create!(baked_good: cake, quantity: 1)
    first, first_id = checkout
    second, second_id = checkout
    pay_on_stripe(second_id)
    record(first_id)
    record(second_id)
    record(second_id) # a repeated webhook changes nothing

    expect(first.reload.status).to eq("pending")
    expect(second.reload.status).to eq("expired")
    expect(second.paid_cents).to eq(0)
    expect(second.refunded_cents).to eq(5000)
    expect(Order.abandoned_checkouts).to be_empty

    login(customer)
    get "/orders/confirm_payment", params: { session_id: second_id }
    expect(JSON.parse(response.body)).to include("refunded" => true)
  end

  it "refunds a top-up paid just before the order was cancelled" do
    order = paid_order
    id = pay_on_stripe(top_up(order))
    order.reload.cancel!
    record(id)

    expect(order.reload.status).to eq("cancelled")
    expect(order.paid_cents).to eq(0)
  end

  it "refunds an old top-up paid after items were removed" do
    order = paid_order(2)
    order.change_items!([{ baked_good_id: cake.id, quantity: 2 }, { baked_good_id: pie.id, quantity: 1 }])
    id = order.payments.pending.last.stripe_checkout_session_id
    order.reload.change_items!([{ baked_good_id: cake.id, quantity: 1 }])
    record(id)

    order.reload
    expect(order.total).to eq(50)
    expect(order.paid_cents).to eq(5000)
    expect(order.order_items.map(&:baked_good_id)).to eq([cake.id])
  end

  it "keeps what was added to the cart while paying" do
    line = customer.cart_items.create!(baked_good: cake, quantity: 1)
    _order, id = checkout
    line.update!(quantity: 3)
    customer.cart_items.create!(baked_good: pie, quantity: 2)
    record(id)

    expect(customer.cart_items.pluck(:baked_good_id, :quantity)).to contain_exactly([cake.id, 2], [pie.id, 2])
  end

  it "closes an open checkout when its custom item is withdrawn" do
    item = custom_item
    order, id = checkout
    login(admin)
    patch "/baked_goods/#{item.id}/withdraw"

    expect(response).to have_http_status(:no_content)
    expect(order.reload.status).to eq("expired")
    expect(Stripe::Checkout::Session).to have_received(:expire).with(id)
  end

  it "won't withdraw a custom item that was just paid for" do
    item = custom_item
    order, id = checkout
    pay_on_stripe(id)
    login(admin)
    patch "/baked_goods/#{item.id}/withdraw"

    expect(response).to have_http_status(:unprocessable_entity)
    expect(order.reload.status).to eq("pending")
    expect(item.reload.withdrawn_at).to be_nil
  end

  it "frees a custom item when its order is cancelled" do
    item = custom_item
    order, id = checkout
    record(id)
    order.reload.cancel!

    expect(item.reload.custom_status_for(customer)).to eq("not_in_cart")
    expect(item.cart_problem_for(customer)).to be_nil
    login(admin)
    patch "/baked_goods/#{item.id}/withdraw"
    expect(response).to have_http_status(:no_content)
  end
end
