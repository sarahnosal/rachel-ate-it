class Review < ApplicationRecord
    belongs_to :user
    belongs_to :baked_good
    has_many :replies, -> { oldest_first }

    # By when it was posted, so editing doesn't move it. The id settles identical times.
    scope :newest_first, -> { order(created_at: :desc, id: :desc) }

    validates :score, :comment, :user_id, :baked_good_id, presence: true
    validates :score, numericality: { only_integer: true, greater_than_or_equal_to: 1, less_than_or_equal_to: 5 }
end
