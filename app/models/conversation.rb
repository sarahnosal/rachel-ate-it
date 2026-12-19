# A customer's message thread with Rachel (the admin account). Customers start
# them, optionally about one baked good or order; both sides can then reply.
class Conversation < ApplicationRecord
    belongs_to :user  # the customer
    belongs_to :baked_good, optional: true
    belongs_to :order, optional: true
    # validate: false: start! checks the first message itself, for clearer errors.
    has_many :messages, -> { oldest_first }, dependent: :destroy, validate: false, inverse_of: :conversation

    MAX_SUBJECT = 120

    validates :subject, presence: true, length: { maximum: MAX_SUBJECT }
    validates :baked_good, presence: { message: "isn't on the menu anymore" }, if: :baked_good_id?
    validate :order_is_the_customers
    validate :baked_good_is_visible_to_customer, on: :create

    scope :latest_first, -> { order(last_message_at: :desc, id: :desc) }

    # Conversations with something new for this person to read.
    def self.unread_for(user)
        user.admin? ? where(unread_by_admin: true) : where(user: user, unread_by_customer: true)
    end

    # The admin sees every conversation; customers see their own.
    def self.visible_to(user)
        user.admin? ? all : where(user: user)
    end

    # Starts a conversation with its first message, all or nothing.
    def self.start!(user, subject:, body:, baked_good_id: nil, order_id: nil)
        transaction do
            conversation = user.conversations.new(subject: subject.to_s.squish, baked_good_id: baked_good_id.presence,
                                                  order_id: order_id.presence, last_message_at: Time.current)
            message = conversation.messages.build(user: user, body: body)
            conversation.unread_by_admin = true
            # Both are checked first, so a blank message doesn't hide a blank subject.
            conversation.valid?
            message.valid?
            message.errors.each { |e| conversation.errors.add(e.attribute, e.message) }
            raise ActiveRecord::RecordInvalid, conversation if conversation.errors.any?
            conversation.save!
            conversation
        end
    end

    # Adds a reply and marks it unread for the other side.
    def reply!(sender, body)
        transaction do
            lock!
            message = messages.create!(user: sender, body: body)
            if sender.admin?
                update!(last_message_at: message.created_at, unread_by_customer: true)
            else
                update!(last_message_at: message.created_at, unread_by_admin: true)
            end
            message
        end
    end

    # Rachel makes a custom item for this conversation's customer, puts it in their
    # cart and offers it in a message. Returns the message.
    def offer_custom_item!(admin, name:, description:, price:, quantity:, category: nil, base_baked_good_id: nil)
        base = base_baked_good_id.present? ? BakedGood.on_menu.find_by(id: base_baked_good_id) : nil
        transaction do
            lock!
            item = BakedGood.create!(custom_for: user, conversation: self, name: name.to_s.squish,
                                     description: description, price: price, custom_quantity: quantity,
                                     category: category.presence,
                                     image: base&.image_url)
            user.cart_items.create!(baked_good: item, quantity: item.custom_quantity)
            each = item.custom_quantity > 1 ? " (#{item.custom_quantity} × $#{item.price})" : ""
            message = messages.create!(user: admin, custom_item: item,
                                       body: "I've made a custom order for you: #{item.name}, $#{item.price * item.custom_quantity}#{each}. " \
                                             "It's in your cart. Check out from there to choose pickup or delivery and pay.")
            update!(last_message_at: message.created_at, unread_by_customer: true)
            message
        end
    end

    def unread_for?(viewer)
        viewer.admin? ? unread_by_admin : unread_by_customer
    end

    def mark_read_by!(viewer)
        column = viewer.admin? ? :unread_by_admin : :unread_by_customer
        update_column(column, false) if self[column]
    end

    private

    # Someone else's custom item reads the same as one that doesn't exist.
    def baked_good_is_visible_to_customer
        return unless baked_good && !baked_good.visible_to?(user)
        errors.add(:baked_good, "isn't on the menu anymore")
    end

    def order_is_the_customers
        return if order_id.blank?
        errors.add(:order, "isn't one of your orders") unless user&.orders&.visible&.exists?(order_id)
    end
end
