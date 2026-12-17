class ApplicationController < ActionController::API
  include ActionController::Cookies
  
  rescue_from ActiveRecord::RecordInvalid, with: :render_unprocessable_entity_response

  before_action :authorize
  after_action :keep_session_cookie_unchanged, if: -> { request.get? }

  private

  # The cookie store re-sends the session cookie on every response that read it.
  # A GET that was already in flight when the user logged out (the header's
  # unread-message check, say) would then put the old login back. Only signup,
  # login and logout change the session, and none of those are GETs.
  def keep_session_cookie_unchanged
    request.session_options[:skip] = true
  end

  def render_unprocessable_entity_response(invalid)
    render json: { errors: invalid.record.errors.full_messages }, status: :unprocessable_entity
  end

  # The same answer for "doesn't exist" and "isn't yours".
  def render_not_found
    render json: { errors: ["Not found"] }, status: :not_found
  end

  def current_user
    @current_user = User.find_by(id: session[:user_id])
  end
  
  def authorize
    return render json: { errors: "Not authorized" }, status: :unauthorized unless current_user
  end

  # For the shop admin's pages.
  def require_admin
    render json: { errors: "Not authorized" }, status: :forbidden unless @current_user.admin?
  end

  # For shopping actions: the admin account runs the shop and doesn't place orders.
  def forbid_admin
    render json: { errors: ["The admin account can't shop"] }, status: :forbidden if @current_user.admin?
  end
end