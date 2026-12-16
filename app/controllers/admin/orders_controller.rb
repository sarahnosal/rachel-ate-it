# Every placed order, for the shop admin.
class Admin::OrdersController < ApplicationController
    before_action :require_admin

    def index
        orders = Order.visible.includes(:user, :order_items, :payments).order(created_at: :desc)
        render json: orders, each_serializer: AdminOrderSerializer
    end

    # PATCH /admin/orders/:id { status }
    def update
        order = Order.visible.includes(:user, :order_items, :payments).find(params[:id])
        order.admin_update_status!(params.require(:status))
        render json: order, serializer: AdminOrderSerializer
    end
end
