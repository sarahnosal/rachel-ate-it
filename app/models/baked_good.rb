class BakedGood < ApplicationRecord
    has_many :reviews, -> { newest_first }
    has_many :users, through: :reviews
    has_many :cart_items, dependent: :destroy

    # A photo Rachel uploaded, stored in the database. The original menu items use
    # `image` instead, a path to a picture bundled with the site ("/image/Cookie.jpeg").
    # Saved along with the listing, so a rejected edit leaves the old photo alone.
    # photo_is_valid does the validating, for readable messages.
    has_one :photo, class_name: "BakedGoodPhoto", dependent: :destroy, autosave: true, validate: false

    MAX_PRICE = 999_999  # dollars; the most Stripe will charge at once

    # What the menu can be filtered by. Stored as the key; the client shows the label.
    CATEGORIES = {
        "cake" => "Cake",
        "cookies" => "Cookies",
        "bars" => "Bars",
        "pies_tarts" => "Pies & Tarts",
        "pastries" => "Pastries",
        "custards_mousses" => "Custards & Mousses",
    }.freeze

    validates :name, presence: true, length: { maximum: 100 }
    validates :price, presence: true, numericality: { only_integer: true, greater_than: 0, less_than_or_equal_to: MAX_PRICE }
    validates :description, presence: true
    validates :category, inclusion: { in: CATEGORIES.keys, message: "must be chosen" }

    scope :in_category, ->(category) { where(category: category) }
    validate :has_picture
    validate :photo_is_valid, if: :photo_changing?

    # Takes an uploaded file from the add or edit form. Nothing is written until save:
    # assigning a new photo to a saved listing would delete the old one immediately.
    def photo_upload=(upload)
        return unless upload.respond_to?(:read)
        fresh = BakedGoodPhoto.from_upload(upload)
        (photo || build_photo).assign_attributes(data: fresh.data, byte_size: fresh.byte_size, content_type: fresh.content_type)
        self.image = nil  # an upload takes the place of a bundled picture
        self.updated_at = Time.current if persisted?  # for a new image_url
    end

    # Where the page loads this item's picture from.
    def image_url
        return image if image.present?
        "/baked_goods/#{id}/photo?v=#{updated_at.strftime('%s%6N')}"
    end

    private

    # Checks only a photo already in memory, so other edits don't load the bytes.
    def photo_changing?
        target = association(:photo).target
        target.present? && target.changed?
    end

    def has_picture
        errors.add(:photo, "is required") if image.blank? && photo.nil?
    end

    def photo_is_valid
        photo.validate
        photo.errors.each { |e| errors.add(:photo, e.message) unless e.attribute == :baked_good }
    end
end
