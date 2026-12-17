# Replies in a conversation, from its customer or from Rachel.
class MessagesController < ApplicationController
    rescue_from ActiveRecord::RecordNotFound, with: :render_not_found

    # POST /conversations/:conversation_id/messages { body }
    def create
        conversation = Conversation.visible_to(@current_user).find(params[:conversation_id])
        message = conversation.reply!(@current_user, params[:body])
        render json: MessageSerializer.new(message).as_json, status: :created
    end
end
