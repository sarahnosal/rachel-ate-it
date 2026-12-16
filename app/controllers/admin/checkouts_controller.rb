# Checkouts customers started but never paid for, for the shop admin to follow up on.
class Admin::CheckoutsController < ApplicationController
    before_action :require_admin

    def index
        render json: Order.abandoned_checkouts, each_serializer: AdminCheckoutSerializer
    end
end
