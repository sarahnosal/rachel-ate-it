# A reply under a review or a blog comment, or to another reply in that thread
# (parent). Every reply points at the thread's review or comment; the database
# enforces that it's exactly one of them.
class Reply < ApplicationRecord
    belongs_to :user
    belongs_to :review, optional: true
    belongs_to :comment, optional: true
    belongs_to :parent, class_name: "Reply", optional: true
    has_many :children, class_name: "Reply", foreign_key: :parent_id

    # A thread reads like a conversation, so unlike reviews and comments it's oldest first.
    scope :oldest_first, -> { order(:created_at, :id) }

    validates :body, presence: true
end
