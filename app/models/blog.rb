class Blog < ApplicationRecord
    has_many :comments, -> { newest_first }
    has_many :users, through: :comments

    # A photo Rachel uploaded, stored in the database. The original posts use
    # `image` instead, a path to a picture bundled with the site ("/image/Donuts.jpeg").
    has_one :photo, class_name: "BlogPhoto", dependent: :destroy

    validates :name, :restaurant, presence: true, length: { maximum: 100 }
    validates :description, :post, presence: true
    validate :has_picture
    validate :photo_is_valid, if: -> { photo&.new_record? }

    # Takes an uploaded file from the add form.
    def photo_upload=(upload)
        self.photo = BlogPhoto.from_upload(upload) if upload.respond_to?(:read)
    end

    # Where the page loads this post's picture from.
    def image_url
        return image if image.present?
        "/blogs/#{id}/photo?v=#{updated_at.to_i}"
    end

    private

    def has_picture
        errors.add(:photo, "is required") if image.blank? && photo.nil?
    end

    def photo_is_valid
        photo.validate
        photo.errors.each { |e| errors.add(:photo, e.message) unless e.attribute == :blog }
    end
end
