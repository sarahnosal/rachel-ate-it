# Messages between customers and Rachel. Customers see and start their own
# conversations; the admin sees all of them and replies.
class ConversationsController < ApplicationController
    before_action :forbid_admin_starting, only: [:create]
    before_action :require_admin, only: [:offer_custom_item]
    rescue_from ActiveRecord::RecordNotFound, with: :render_not_found

    def index
        conversations = Conversation.visible_to(@current_user).latest_first
                                    .includes(:user, :baked_good, messages: :user)
        render json: conversations, each_serializer: ConversationSerializer, viewer: @current_user
    end

    # Opening a conversation marks it read.
    def show
        conversation = find_conversation
        render json: conversation, serializer: ConversationSerializer, viewer: @current_user, with_messages: true
        conversation.mark_read_by!(@current_user)
    end

    def create
        conversation = Conversation.start!(@current_user, **start_params.to_h.symbolize_keys)
        conversation.mark_read_by!(@current_user)
        render json: conversation, serializer: ConversationSerializer, viewer: @current_user, with_messages: true,
               status: :created
    end

    # Rachel accepts a custom order: it goes into the customer's cart, and a
    # message in the conversation offers it.
    def offer_custom_item
        conversation = Conversation.find(params[:id])
        message = conversation.offer_custom_item!(@current_user, **params.permit(:name, :description, :price, :quantity, :category, :base_baked_good_id).to_h.symbolize_keys)
        render json: MessageSerializer.new(message).as_json, status: :created
    end

    # For the envelope in the header.
    def unread_count
        render json: { count: Conversation.unread_for(@current_user).count }
    end

    private

    def find_conversation
        Conversation.visible_to(@current_user).includes(:user, :baked_good, messages: :user).find(params[:id])
    end

    # Never :user_id. A baked good or order only sets what the conversation is about.
    def start_params
        params.permit(:subject, :body, :baked_good_id, :order_id)
    end

    # Rachel answers customers rather than starting conversations herself.
    def forbid_admin_starting
        render json: { errors: ["Rachel replies to customers' messages and can't start a new one"] }, status: :forbidden if @current_user.admin?
    end
end
