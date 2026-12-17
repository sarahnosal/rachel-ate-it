class ReviewsController < ApplicationController
    rescue_from ActiveRecord::RecordNotFound, with: :render_not_found

    def index
        reviews = Review.newest_first.includes(replies: :user)
        render json: reviews
    end

    def show
        review = Review.find(params[:id])
        render json: review
    end

    def create
        review =  @current_user.reviews.create!(create_params)
        render json: review, status: :created 
    end

    def destroy
        review = @current_user.reviews.find(params[:id])
        review.destroy
        head :no_content
    end

    def update
        review = @current_user.reviews.find(params[:id])
        review.update!(update_params)
        render json: review
    end

    private

    # Never :user_id. The author is always the logged-in user.
    def create_params
        params.require(:review).permit(:score, :comment, :baked_good_id)
    end

    # Editing changes the content only, not what it's about.
    def update_params
        params.require(:review).permit(:score, :comment)
    end
    
end