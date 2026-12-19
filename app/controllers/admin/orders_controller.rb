# Every placed order, for the shop admin.
class Admin::OrdersController < ApplicationController
    before_action :require_admin

    def index
        orders = Order.visible.includes(:user, :payments, order_items: :baked_good).order(created_at: :desc)
        render json: orders, each_serializer: AdminOrderSerializer
        # Seeing the list clears the header's count. Only what was just sent, so an
        # order paid meanwhile still counts.
        Order.where(id: orders.map(&:id), unseen_by_admin: true).update_all(unseen_by_admin: false)
    end

    # For the Account link in the header.
    def unseen_count
        render json: { count: Order.active.where(unseen_by_admin: true).count }
    end

    # PATCH /admin/orders/:id { status }
    def update
        order = Order.visible.includes(:user, :payments, order_items: :baked_good).find(params[:id])
        order.admin_update_status!(params.require(:status))
        render json: order, serializer: AdminOrderSerializer
    end
end
