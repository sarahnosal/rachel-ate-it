class BakedGoodsController < ApplicationController
    # Anyone can browse. Changing anything takes a login.
    skip_before_action :authorize, only: [:index, :show, :photo]
    before_action :require_admin, only: [:create, :update]
    rescue_from ActiveRecord::RecordNotFound, with: :render_not_found

    def index
        # In the order they were added, so editing one doesn't move it.
        # ?category=cookies narrows the menu to one category.
        baked_goods = BakedGood.order(:id)
        baked_goods = baked_goods.in_category(params[:category]) if params[:category].present?
        render json: baked_goods
    end

    def show
        baked_good = BakedGood.find(params[:id])
        # Reply threads only load on the item's own page, not in the menu list.
        render json: baked_good, include: ['reviews.replies']
    end

    # The admin adds a new item to the menu. Sent as multipart form data so the photo can come along.
    def create
        baked_good = BakedGood.new(listing_params)
        baked_good.photo_upload = params[:photo]
        baked_good.save!
        render json: baked_good, status: :created
    end

    # The admin edits a listing, sending only what changed. Orders keep the name and price they were placed at.
    def update
        baked_good = BakedGood.find(params[:id])
        baked_good.assign_attributes(listing_params)
        baked_good.photo_upload = params[:photo]
        baked_good.save!
        render json: baked_good
    end

    # GET /baked_goods/:id/photo: an uploaded photo's bytes. The URL changes whenever
    # the item does (?v=...), so browsers can keep it cached for a long time.
    def photo
        photo = BakedGoodPhoto.find_by!(baked_good_id: params[:id])
        expires_in 1.year, public: true
        send_data photo.data, type: photo.content_type, disposition: "inline"
    end

    private

    # Never :image. Pictures only change through an upload.
    def listing_params
        params.permit(:name, :price, :description, :category)
    end
end
