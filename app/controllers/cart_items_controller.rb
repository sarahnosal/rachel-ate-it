# Every action is scoped to the logged-in user's cart (authorize runs first).
class CartItemsController < ApplicationController
    before_action :forbid_admin

    def index
        render json: @current_user.cart_items.includes(:baked_good).order(:created_at)
    end

    # Adding a baked good that's already in the cart bumps its quantity instead.
    def create
        item = @current_user.cart_items.find_or_initialize_by(baked_good_id: params[:baked_good_id])
        item.quantity = item.new_record? ? quantity_param : item.quantity + quantity_param
        item.save!
        render json: item, status: :created
    end

    def update
        item = @current_user.cart_items.find(params[:id])
        item.update!(quantity: params[:quantity])
        render json: item
    end

    def destroy
        @current_user.cart_items.find(params[:id]).destroy
        head :no_content
    end

    private

    def quantity_param
        [params.fetch(:quantity, 1).to_i, 1].max
    end
end
