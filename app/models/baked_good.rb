class BakedGood < ApplicationRecord
    has_many :reviews, -> { newest_first }
    has_many :users, through: :reviews
    has_many :cart_items, dependent: :destroy
    has_many :order_items

    # Custom items: made by Rachel for one customer from a conversation. They're
    # not on the menu, and only that customer (and Rachel) can see or buy them.
    belongs_to :custom_for, class_name: "User", optional: true
    belongs_to :conversation, optional: true
    scope :on_menu, -> { where(custom_for_id: nil) }
    CUSTOM_PICTURE = "/image/custom-order.svg"
    MAX_CUSTOM_QUANTITY = 1000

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
    validates :price, presence: true, numericality: { only_integer: true, greater_than: 0, less_than_or_equal_to: MAX_PRICE }, unless: :showcase?
    validates :description, presence: true
    # Custom orders (and showcases made from older ones) may have no category.
    validates :category, inclusion: { in: CATEGORIES.keys, message: "must be chosen" }, unless: -> { (custom? || showcase?) && category.nil? }
    validates :custom_quantity, numericality: { only_integer: true, greater_than: 0, less_than_or_equal_to: MAX_CUSTOM_QUANTITY }, if: :custom?

    scope :in_category, ->(category) { where(category: category) }
    validate :has_picture, unless: -> { custom? || showcase? }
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
        return CUSTOM_PICTURE if (custom? || showcase?) && photo.nil?
        "/baked_goods/#{id}/photo?v=#{updated_at.strftime('%s%6N')}"
    end

    def custom?
        custom_for_id.present?
    end

    # Puts a finished custom order on the menu as a showcase: same name, description,
    # category and picture, no price. Done once per custom item.
    def showcase!
        return unless custom?
        BakedGood.find_by(showcased_from_id: id) ||
            BakedGood.create!(showcase: true, showcased_from_id: id, name: name, description: description,
                              category: category, image: image, price: nil)
    end

    def withdrawn?
        withdrawn_at.present?
    end

    # True once it's on an order the customer placed, unless that order was cancelled.
    def ordered?
        order_items.joins(:order).merge(Order.active).exists?
    end

    # Who can see it: menu items are public; custom ones are for their customer and Rachel.
    def visible_to?(user)
        !custom? || (user && (user.admin? || user.id == custom_for_id))
    end

    # Why `user` can't put it in their cart, or nil if they can.
    def cart_problem_for(user)
        return "This was a custom creation. Message Rachel to order one like it" if showcase?
        return nil unless custom?
        return "That item isn't available" unless user.id == custom_for_id
        return "Rachel withdrew this custom order" if withdrawn?
        return "You've already ordered this custom item" if ordered?
        nil
    end

    # Where the customer sees it: the cart for now, and the order once it's placed.
    def custom_status_for(user)
        return "withdrawn" if withdrawn?
        order_item = order_items.joins(:order).merge(Order.active).first
        return "ordered" if order_item
        user.cart_items.exists?(baked_good_id: id) ? "in_cart" : "not_in_cart"
    end

    def ordered_order_id
        order_items.joins(:order).merge(Order.active).pick(:order_id)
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
