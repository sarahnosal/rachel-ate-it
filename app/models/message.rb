# One message in a conversation, from the customer or from Rachel.
class Message < ApplicationRecord
    belongs_to :conversation
    belongs_to :user  # who sent it
    belongs_to :custom_item, class_name: "BakedGood", optional: true  # a custom order Rachel offered

    MAX_BODY = 5000

    scope :oldest_first, -> { order(:created_at, :id) }

    validates :body, presence: true, length: { maximum: MAX_BODY }

    def from_rachel?
        user.admin?
    end
end
