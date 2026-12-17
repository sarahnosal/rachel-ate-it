class User < ApplicationRecord

    has_secure_password

    has_many :reviews, -> { newest_first }
    has_many :baked_goods, through: :reviews
    accepts_nested_attributes_for :baked_goods, allow_destroy: true

    has_many :comments, -> { newest_first }
    has_many :blogs, through: :comments

    has_many :replies

    has_many :cart_items, dependent: :destroy
    has_many :orders, dependent: :destroy
    has_many :conversations, dependent: :destroy  # with Rachel
    # Made for them by Rachel. After orders, which refer to them.
    has_many :custom_items, class_name: "BakedGood", foreign_key: :custom_for_id, dependent: :destroy

    validates :username, presence: true, uniqueness: true
    validates :name, presence: true

    # Usernames nobody can sign up with, so no one can pass as the shop admin.
    # Checked ignoring case and surrounding spaces; existing accounts aren't affected.
    # Admin accounts (made by SiteSetup, never by signup) may use them.
    RESERVED_USERNAMES = %w[admin administrator].freeze
    validate :username_not_reserved, on: :create, unless: :admin?

    private

    def username_not_reserved
        if RESERVED_USERNAMES.include?(username.to_s.strip.downcase)
            errors.add(:username, "isn't available")
        end
    end
end
