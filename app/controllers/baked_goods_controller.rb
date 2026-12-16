class BakedGoodsController < ApplicationController
    skip_before_action :authorize, only: [:photo]
    before_action :require_admin, only: [:create]

    def index
        render json: BakedGood.all
    end

    def show
        baked_good = BakedGood.find(params[:id])
        render json: baked_good
    end

    # The admin adds a new item to the menu. Sent as multipart form data so the photo can come along.
    def create
        baked_good = BakedGood.new(params.permit(:name, :price, :description))
        baked_good.photo_upload = params[:photo]
        baked_good.save!
        render json: baked_good, status: :created
    end

    # GET /baked_goods/:id/photo: an uploaded photo's bytes. The URL changes whenever
    # the item does (?v=...), so browsers can keep it cached for a long time.
    def photo
        photo = BakedGoodPhoto.find_by!(baked_good_id: params[:id])
        expires_in 1.year, public: true
        send_data photo.data, type: photo.content_type, disposition: "inline"
    end
end
