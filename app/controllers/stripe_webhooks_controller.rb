# Receives events from Stripe (POST /stripe/webhook). Not behind login: Stripe
# signs each request with STRIPE_WEBHOOK_SECRET, and anything unsigned is rejected.
class StripeWebhooksController < ActionController::API
    HANDLED = {
        "checkout.session.completed" => :complete!,
        "checkout.session.async_payment_succeeded" => :complete!,
        "checkout.session.expired" => :expire!,
        "checkout.session.async_payment_failed" => :expire!,
    }.freeze

    def create
        secret = ENV["STRIPE_WEBHOOK_SECRET"]
        return head :bad_request if secret.blank?

        event = Stripe::Webhook.construct_event(request.body.read, request.headers["Stripe-Signature"], secret)
        if (handler = HANDLED[event.type])
            StripePayments.public_send(handler, event.data.object)
        end
        head :ok
    rescue JSON::ParserError, Stripe::SignatureVerificationError
        head :bad_request
    rescue StripePayments::Error
        head :ok  # a session this app doesn't know about (e.g. another app on the same Stripe account)
    end
end
