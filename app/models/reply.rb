# A reply under a review or a blog comment. Threads are one level deep: replies
# don't get replies of their own. The database enforces that it has exactly one parent.
class Reply < ApplicationRecord
    belongs_to :user
    belongs_to :review, optional: true
    belongs_to :comment, optional: true

    # A thread reads like a conversation, so unlike reviews and comments it's oldest first.
    scope :oldest_first, -> { order(:created_at, :id) }

    validates :body, presence: true
end
