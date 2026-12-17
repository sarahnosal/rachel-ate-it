class CommentsController < ApplicationController
    rescue_from ActiveRecord::RecordNotFound, with: :render_not_found

    def index
        comments = Comment.newest_first.includes(replies: :user)
        render json: comments
    end

    def show
        comment = Comment.find(params[:id])
        render json: comment
    end

    def create
        comment =  @current_user.comments.create!(create_params)
        render json: comment, status: :created 
    end

    def destroy
        comment = @current_user.comments.find(params[:id])
        comment.destroy
        head :no_content
    end

    def update
        comment = @current_user.comments.find(params[:id])
        comment.update!(update_params)
        render json: comment
    end

    private

    # Never :user_id. The author is always the logged-in user.
    def create_params
        params.require(:comment).permit(:bcomment, :blog_id)
    end

    # Editing changes the content only, not what it's about.
    def update_params
        params.require(:comment).permit(:bcomment)
    end
end
