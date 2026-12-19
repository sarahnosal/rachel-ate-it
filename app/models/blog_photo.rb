# The bytes of an uploaded blog post photo. Loaded only when the photo itself is
# requested (see BlogsController#photo), never when listing posts.
class BlogPhoto < ApplicationRecord
    belongs_to :blog

    # Same rules as the menu's photos.
    TYPES = BakedGoodPhoto::TYPES
    MAX_SIZE = BakedGoodPhoto::MAX_SIZE

    validates :content_type, inclusion: { in: TYPES, message: "must be a JPEG, PNG, WebP or GIF image" }
    validates :byte_size, numericality: { less_than_or_equal_to: MAX_SIZE, message: "must be 5 MB or smaller" }

    # Builds a photo from an uploaded file (ActionDispatch::Http::UploadedFile). As with
    # menu photos, the type comes from the bytes alone, not the file's name.
    def self.from_upload(upload)
        data = upload.read
        new(data: data, byte_size: data.bytesize, content_type: Marcel::MimeType.for(StringIO.new(data)))
    end
end
