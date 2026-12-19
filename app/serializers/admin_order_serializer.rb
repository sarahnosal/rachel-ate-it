# An order plus the account that placed it, for the admin orders list.
class AdminOrderSerializer < OrderSerializer
  attributes :username, :status_options, :new_order

  # Placed since Rachel last looked at the list.
  def new_order
    object.unseen_by_admin
  end

  def username
    object.user&.username
  end

  # What the admin can set this order to; empty when it can't be changed (e.g. cancelled).
  def status_options
    object.workflow.include?(object.status) ? object.workflow : []
  end
end
