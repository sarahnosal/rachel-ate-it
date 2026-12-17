# Every action is scoped to the logged-in user's cart (authorize runs first).
class CartItemsController < ApplicationController
    before_action :forbid_admin

    def index
        render json: @current_user.cart_items.includes(:baked_good).order(:created_at)
    end

    # Adding a baked good that's already in the cart bumps its quantity instead.
    # Custom items always come in the quantity Rachel set.
    def create
        baked_good = BakedGood.find_by(id: params[:baked_good_id])
        problem = baked_good ? baked_good.cart_problem_for(@current_user) : "That item isn't available"
        return render json: { errors: [problem] }, status: :unprocessable_entity if problem

        item = @current_user.cart_items.find_or_initialize_by(baked_good: baked_good)
        if baked_good.custom?
            item.quantity = baked_good.custom_quantity
        else
            item.quantity = item.new_record? ? quantity_param : item.quantity + quantity_param
        end
        item.save!
        render json: item, status: :created
    end

    def update
        item = @current_user.cart_items.find(params[:id])
        if item.baked_good.custom?
            return render json: { errors: ["Rachel set the quantity for this custom order. Message her to change it."] }, status: :unprocessable_entity
        end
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
