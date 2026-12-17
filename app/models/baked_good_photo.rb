# The bytes of an uploaded baked good photo. Loaded only when the photo itself is
# requested (see BakedGoodsController#photo), never when listing baked goods.
class BakedGoodPhoto < ApplicationRecord
    belongs_to :baked_good

    # Types every browser can show (so no HEIC).
    TYPES = %w[image/jpeg image/png image/webp image/gif].freeze
    MAX_SIZE = 5.megabytes

    validates :content_type, inclusion: { in: TYPES, message: "must be a JPEG, PNG, WebP or GIF image" }
    validates :byte_size, numericality: { less_than_or_equal_to: MAX_SIZE, message: "must be 5 MB or smaller" }

    # Builds a photo from an uploaded file (ActionDispatch::Http::UploadedFile). The type
    # comes from the bytes alone, so a broken file named .jpg can't replace a good photo.
    def self.from_upload(upload)
        data = upload.read
        new(data: data, byte_size: data.bytesize, content_type: Marcel::MimeType.for(StringIO.new(data)))
    end
end
