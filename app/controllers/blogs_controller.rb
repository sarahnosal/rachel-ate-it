class BlogsController < ApplicationController
    # Anyone can browse. Changing anything takes a login.
    skip_before_action :authorize, only: [:index, :show, :photo]
    before_action :require_admin, only: [:create]

    def index
        render json: Blog.all
    end

    def show
        blog = Blog.find(params[:id])
        # Reply threads only load on the post's own page, not in the blog list.
        render json: blog, include: ['comments.replies']
    end

    # The admin publishes a new post. Sent as multipart form data so the photo can come along.
    def create
        blog = Blog.new(params.permit(:name, :restaurant, :description, :post))
        blog.photo_upload = params[:photo]
        blog.save!
        render json: blog, status: :created
    end

    # GET /blogs/:id/photo: an uploaded photo's bytes, cached like baked good photos.
    def photo
        photo = BlogPhoto.find_by!(blog_id: params[:id])
        expires_in 1.year, public: true
        send_data photo.data, type: photo.content_type, disposition: "inline"
    end
end
