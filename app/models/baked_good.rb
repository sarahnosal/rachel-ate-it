class BakedGood < ApplicationRecord
    has_many :reviews
    has_many :users, through: :reviews
    has_many :cart_items, dependent: :destroy

    # A photo Rachel uploaded, stored in the database. The original menu items use
    # `image` instead, a path to a picture bundled with the site ("/image/Cookie.jpeg").
    has_one :photo, class_name: "BakedGoodPhoto", dependent: :destroy

    validates :name, presence: true, length: { maximum: 100 }
    validates :price, presence: true, numericality: { only_integer: true, greater_than: 0 }
    validates :description, presence: true
    validate :has_picture
    validate :photo_is_valid, if: -> { photo&.new_record? }

    # Takes an uploaded file from the add form.
    def photo_upload=(upload)
        self.photo = BakedGoodPhoto.from_upload(upload) if upload.respond_to?(:read)
    end

    # Where the page loads this item's picture from.
    def image_url
        return image if image.present?
        "/baked_goods/#{id}/photo?v=#{updated_at.to_i}"
    end

    private

    def has_picture
        errors.add(:photo, "is required") if image.blank? && photo.nil?
    end

    def photo_is_valid
        photo.validate
        photo.errors.each { |e| errors.add(:photo, e.message) unless e.attribute == :baked_good }
    end
end
