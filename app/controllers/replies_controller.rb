class RepliesController < ApplicationController
    rescue_from ActiveRecord::RecordNotFound, with: :render_gone
    # The review or comment was deleted while the reply was being saved.
    rescue_from ActiveRecord::InvalidForeignKey, with: :render_gone

    # POST /reviews/:review_id/replies, /comments/:comment_id/replies or /replies/:reply_id/replies
    def create
        parent = find_parent
        return render json: { errors: ["You can reply to your own post once someone else has replied"] }, status: :forbidden unless can_reply?(parent)

        attrs = reply_params.merge(user: @current_user)
        # An answer to a reply stays in the same review's or comment's thread.
        attrs.merge!(parent: parent, review_id: parent.review_id, comment_id: parent.comment_id) if parent.is_a?(Reply)
        reply = Reply.create!(parent.is_a?(Reply) ? attrs : attrs.merge(parent_key(parent) => parent.id))
        render json: reply, status: :created
    end

    def update
        reply = @current_user.replies.find(params[:id])
        reply.update!(reply_params)
        render json: reply
    end

    def destroy
        reply = @current_user.replies.find(params[:id])
        reply.destroy
        head :no_content
    end

    private

    # From the URL only: request.path_parameters, so the body can't pick a different parent.
    def find_parent
        ids = request.path_parameters
        return Reply.find(ids[:reply_id]) if ids[:reply_id]
        ids[:review_id] ? Review.find(ids[:review_id]) : Comment.find(ids[:comment_id])
    end

    # Replies are for other people's posts, and for authors answering those who replied to theirs.
    def can_reply?(parent)
        answers = parent.is_a?(Reply) ? parent.children : parent.replies
        parent.user_id != @current_user.id || answers.where.not(user_id: @current_user.id).exists?
    end

    def parent_key(post)
        post.is_a?(Review) ? :review_id : :comment_id
    end

    # Shown in the popup. Like render_not_found, it doesn't say whether it was someone else's.
    def render_gone
        render json: { errors: ["That's no longer there. Refresh the page to see the latest."] }, status: :not_found
    end

    # Never :user_id or a parent id.
    def reply_params
        params.require(:reply).permit(:body)
    end
end
