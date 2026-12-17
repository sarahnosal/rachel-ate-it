# A conversation as the viewer (instance_options[:viewer]) sees it. The list gets
# a preview of the latest message; with_messages: true adds the whole thread.
class ConversationSerializer < ActiveModel::Serializer
  attributes :id, :subject, :customer_name, :customer_username, :baked_good, :order_id,
             :last_message_at, :unread, :preview, :created_at
  attribute :messages, if: -> { instance_options[:with_messages] }

  def customer_name
    object.user.name
  end

  def customer_username
    object.user.username
  end

  def baked_good
    bg = object.baked_good
    bg && { id: bg.id, name: bg.name, image: bg.image_url }
  end

  def unread
    object.unread_for?(instance_options[:viewer])
  end

  # The latest message, shortened, and who sent it.
  def preview
    last = object.messages.last
    last && { body: last.body.truncate(140), from_rachel: last.from_rachel? }
  end

  def messages
    object.messages.map { |m| MessageSerializer.new(m).as_json }
  end
end
