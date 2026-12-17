class Comment < ApplicationRecord
    belongs_to :user
    belongs_to :blog
    has_many :replies, -> { oldest_first }

    # By when it was posted, so editing doesn't move it. The id settles identical times.
    scope :newest_first, -> { order(created_at: :desc, id: :desc) }

    validates :bcomment, :user_id, :blog_id, presence: true

end
