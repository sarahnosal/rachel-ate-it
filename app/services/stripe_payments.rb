# Talks to Stripe for order payments: hosted Checkout for charges, and the
# Refunds API for money going back. Every Stripe payment or refund gets a
# Payment row, so an order's paid amount is always the sum of its rows.
module StripePayments
    SESSION_LIFETIME = 30.minutes  # Stripe's minimum; unpaid sessions expire after this

    class Error < StandardError; end

    module_function

    # Sends the customer to Stripe to pay for a newly placed order.
    # Returns the Stripe-hosted URL to redirect to.
    def start_order_checkout!(order)
        line_items = order.order_items.map do |item|
            line_item(item.name, item.price * 100, item.quantity)
        end
        line_items << line_item("Delivery fee", order.delivery_fee * 100, 1) if order.delivery_fee.positive?

        start_checkout!(
            order: order,
            kind: "order",
            amount_cents: order.total * 100,
            line_items: line_items,
            success_url: "#{app_url}/checkout/complete?session_id={CHECKOUT_SESSION_ID}",
            cancel_url: "#{app_url}/checkout?payment=cancelled"
        )
    end

    # Sends the customer to Stripe to pay for items added to an order they've
    # already paid for. The changes in `lines` are applied only once paid.
    def start_difference_checkout!(order, amount_cents, lines)
        # Only one top-up at a time: drop any earlier unpaid one for this order.
        expire_pending_sessions!(order, kind: "difference")

        start_checkout!(
            order: order,
            kind: "difference",
            amount_cents: amount_cents,
            line_items: [line_item("Changes to order ##{order.id}", amount_cents, 1)],
            pending_items: lines,
            success_url: "#{app_url}/account?payment_session={CHECKOUT_SESSION_ID}",
            cancel_url: "#{app_url}/account?payment=cancelled"
        )
    end

    # Records a finished Checkout Session. Safe to call more than once (the
    # webhook and the customer's return can both arrive); only the first counts.
    # Returns the Payment.
    def complete!(session)
        payment = Payment.find_by(stripe_checkout_session_id: session.id)
        raise Error, "Unknown checkout session" unless payment

        # (`next` rather than `return` inside transactions: returning out of one is deprecated in Rails 6.1.)
        Payment.transaction do
            payment.lock!
            next if payment.status != "pending"
            next unless session.payment_status == "paid"

            payment.update!(status: "succeeded", stripe_payment_intent_id: session.payment_intent)
            order = payment.order
            order.lock!

            case payment.kind
            when "order"
                order.mark_paid!
            when "difference"
                if order.changeable?
                    order.apply_items!(payment.pending_items.map(&:symbolize_keys))
                else
                    # The order moved on (e.g. marked ready) before the payment came in.
                    refund_cents!(order, payment.amount_cents, only: payment)
                end
            end
        end
        payment
    end

    # Marks an unpaid Checkout Session as abandoned.
    def expire!(session)
        payment = Payment.find_by(stripe_checkout_session_id: session.id)
        return unless payment

        Payment.transaction do
            payment.lock!
            next unless payment.status == "pending"
            payment.update!(status: "expired")
            payment.order.update!(status: "expired") if payment.kind == "order" && payment.order.status == "awaiting_payment"
        end
    end

    # Refunds `cents` back to the customer, newest charges first.
    def refund_cents!(order, cents, only: nil)
        remaining = cents
        charges = only ? [only] : order.payments.charges.succeeded.order(created_at: :desc)
        charges.each do |charge|
            break unless remaining.positive?
            amount = [charge.refundable_cents, remaining].min
            next unless amount.positive?

            refund = Stripe::Refund.create(
                { payment_intent: charge.stripe_payment_intent_id, amount: amount, metadata: { order_id: order.id } },
                { idempotency_key: "refund-#{charge.id}-#{charge.refunded_cents}-#{amount}" }
            )
            charge.update!(refunded_cents: charge.refunded_cents + amount)
            order.payments.create!(kind: "refund", status: "succeeded", amount_cents: amount, stripe_refund_id: refund.id)
            remaining -= amount
        end
        raise Error, "Couldn't refund the full amount" if remaining.positive?
    end

    def expire_pending_sessions!(order, kind: nil)
        scope = order.payments.pending.where.not(stripe_checkout_session_id: nil)
        scope = scope.where(kind: kind) if kind
        scope.find_each do |payment|
            begin
                Stripe::Checkout::Session.expire(payment.stripe_checkout_session_id)
            rescue Stripe::InvalidRequestError
                # Already expired or completed on Stripe's side.
            end
            payment.update!(status: "expired")
        end
    end

    def start_checkout!(order:, kind:, amount_cents:, line_items:, success_url:, cancel_url:, pending_items: nil)
        ensure_configured!
        payment = order.payments.create!(kind: kind, amount_cents: amount_cents, pending_items: pending_items)
        session = Stripe::Checkout::Session.create(
            mode: "payment",
            line_items: line_items,
            customer_email: order.email,
            client_reference_id: order.id.to_s,
            metadata: { order_id: order.id, payment_id: payment.id },
            payment_intent_data: { metadata: { order_id: order.id, payment_id: payment.id } },
            success_url: success_url,
            cancel_url: cancel_url,
            expires_at: (Time.current + SESSION_LIFETIME).to_i
        )
        payment.update!(stripe_checkout_session_id: session.id)
        session.url
    end

    def line_item(name, unit_amount_cents, quantity)
        {
            price_data: { currency: "usd", product_data: { name: name }, unit_amount: unit_amount_cents },
            quantity: quantity
        }
    end

    def app_url
        Rails.application.config.x.app_url
    end

    def ensure_configured!
        raise Error, "Payments aren't set up yet (missing STRIPE_SECRET_KEY)" if Stripe.api_key.blank?
    end
end
