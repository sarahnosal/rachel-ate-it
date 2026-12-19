# The logged-in user's orders: list, place and pay, reschedule, edit items or
# address, or cancel (authorize runs first). Payment goes through Stripe Checkout;
# see StripePayments.
class OrdersController < ApplicationController
    rescue_from Stripe::StripeError, StripePayments::Error, with: :render_payment_error
    rescue_from Order::PricesChanged, with: :render_prices_changed
    before_action :forbid_admin, only: [:create]

    def index
        orders = @current_user.orders.visible.includes(:payments, order_items: :baked_good).order(created_at: :desc)
        render json: orders
        # Seeing the list clears the header's dot.
        Order.where(id: orders.map(&:id), unseen_by_customer: true).update_all(unseen_by_customer: false)
    end

    # For the dot on the header's Account link.
    def unseen_count
        render json: { count: @current_user.orders.visible.where(unseen_by_customer: true).count }
    end

    # What checkout starts filled in with: the latest of each from the orders they've
    # placed. A pickup order has no address, so that can come from an older one.
    def contact_details
        orders = @current_user.orders.visible.order(created_at: :desc).to_a
        address = orders.find { |o| o.address_line1.present? }
        render json: {
            email: orders.first&.email,
            phone: orders.find { |o| o.phone.present? }&.phone,
            **Order::ADDRESS_PARTS.index_with { |part| address&.public_send(part) }
        }
    end

    # Creates an unpaid order and returns the Stripe page to pay on.
    def create
        order = Order.place_from_cart!(@current_user, order_params, expected_subtotal: params[:expected_subtotal])
        begin
            url = StripePayments.start_order_checkout!(order)
        rescue Stripe::StripeError, StripePayments::Error
            order.update!(status: "expired")
            raise
        end
        render json: { order: serialize(order), checkout_url: url }, status: :created
    end

    # Called when the customer comes back from Stripe (?session_id=...). Checks
    # with Stripe and records the payment if the webhook hasn't already.
    def confirm_payment
        payment = Payment.joins(:order).where(orders: { user_id: @current_user.id })
                         .find_by!(stripe_checkout_session_id: params.require(:session_id))
        session = Stripe::Checkout::Session.retrieve(payment.stripe_checkout_session_id)
        case session.status
        when "complete" then StripePayments.complete!(session)
        when "expired" then StripePayments.expire!(session)
        end
        payment.reload
        render json: { payment_status: payment.status, kind: payment.kind, amount_cents: payment.amount_cents,
                       refunded: payment.refunded_cents >= payment.amount_cents,
                       order: serialize(payment.order.reload) }
    end

    # Only a pickup order's date can be changed here; delivery orders get an estimate instead.
    def update
        order = find_order
        order.reschedule!(params.require(:pickup_date))
        render json: order
    end

    # Change the order's contents: { items: [{ baked_good_id, quantity }, ...], expected_subtotal }
    # Responds with the order, plus checkout_url when the customer needs to pay
    # more (the changes are saved after they pay) or refunded_cents when money went back.
    def update_items
        order = find_order
        result = order.change_items!(params.require(:items).map { |i| i.permit(:baked_good_id, :quantity) },
                                     expected_subtotal: params[:expected_subtotal])
        render json: { order: serialize(order.reload), checkout_url: result[:checkout_url],
                       amount_due_cents: result[:amount_due_cents], refunded_cents: result[:refunded_cents] }
    end

    def update_address
        order = find_order
        order.update_address!(params.permit(*Order::ADDRESS_PARTS).to_h.symbolize_keys)
        render json: order
    end

    # Cancels and refunds whatever was paid.
    def cancel
        order = find_order
        order.cancel!
        render json: order
    end

    private

    def find_order
        @current_user.orders.visible.includes(order_items: :baked_good).find(params[:id])
    end

    def order_params
        params.permit(:name, :email, :phone, :pickup_date, :notes, :fulfillment, *Order::ADDRESS_PARTS)
    end

    def serialize(order)
        OrderSerializer.new(order).as_json
    end

    # The page reloads its prices on price_changed, so they can check the new total.
    def render_prices_changed
        render json: { price_changed: true,
                       errors: ["Prices or items changed since this page loaded. Check the updated total, then try again."] },
               status: :conflict
    end

    def render_payment_error(error)
        Rails.logger.error("[payments] #{error.class}: #{error.message}")
        message = error.is_a?(StripePayments::Error) ? error.message : "We couldn't reach our payment provider. Please try again."
        render json: { errors: [message] }, status: :bad_gateway
    end
end
