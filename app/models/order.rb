class Order < ApplicationRecord
    belongs_to :user
    has_many :order_items, dependent: :destroy
    has_many :payments, dependent: :destroy

    # awaiting_payment -> pending (paid; "Order placed") -> in_progress -> ready ("Finished")
    # -> picked_up (pickup orders) or shipped (delivery orders), or cancelled while pending.
    # Picked up and shipped orders are complete. Unpaid orders whose Stripe session lapses
    # become expired.
    STATUSES = %w[awaiting_payment pending in_progress ready shipped picked_up cancelled expired].freeze

    # Statuses the admin can move an order between, in order.
    PICKUP_WORKFLOW = %w[pending in_progress ready picked_up].freeze
    DELIVERY_WORKFLOW = %w[pending in_progress ready shipped].freeze

    # Orders the customer sees: placed and paid (or placed before payments existed).
    scope :visible, -> { where.not(status: %w[awaiting_payment expired]) }
    # Placed and not called off.
    scope :active, -> { visible.where.not(status: "cancelled") }

    # The latest checkout each customer started but never paid for, newest first.
    # Skipped when the customer placed a paid order afterwards.
    def self.abandoned_checkouts
        unpaid = where(status: %w[awaiting_payment expired]).includes(:user, :order_items).order(created_at: :desc)
        latest_per_user = unpaid.to_a.uniq(&:user_id)
        last_paid_at = visible.where(user_id: latest_per_user.map(&:user_id)).group(:user_id).maximum(:created_at)
        latest_per_user.reject do |o|
            # paid_by_card?: a duplicate checkout that was paid and then refunded.
            (last_paid_at[o.user_id] && last_paid_at[o.user_id] > o.created_at) || o.paid_by_card?
        end
    end

    # The customer was shown a different total, e.g. because the admin has since changed a price.
    class PricesChanged < StandardError; end

    FULFILLMENTS = %w[pickup delivery].freeze

    DELIVERY_FEE = 10
    FREE_DELIVERY_AT = 200  # items subtotal of this much or more gets free delivery

    # A delivery address, entered in parts. delivery_address holds all of it on one
    # line for showing (orders placed before the parts existed only have that).
    ADDRESS_PARTS = %i[address_line1 address_line2 city state zip].freeze
    US_STATES = %w[
        AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO
        MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY
    ].freeze
    ZIP_FORMAT = /\A\d{5}(-\d{4})?\z/

    before_validation :normalize_phone
    # Finished custom orders go on the menu as showcases. After commit, so a problem
    # there can't undo the status change.
    after_commit :showcase_custom_items, on: :update, if: -> { saved_change_to_status? && status.in?(%w[picked_up shipped]) }
    before_validation :normalize_address

    validates :name, :email, presence: true
    validates :fulfillment, inclusion: { in: FULFILLMENTS, message: "must be pickup or delivery" }
    # Checked when the order is placed or the address changes, so older orders
    # with only a one-line address can still be edited or cancelled.
    validates :address_line1, :city, :state, :zip, presence: true, if: :address_needs_check?
    validates :state, inclusion: { in: US_STATES, message: "must be a US state" }, allow_blank: true, if: :address_needs_check?
    validates :zip, format: { with: ZIP_FORMAT, message: "must be 5 digits, like 60601" }, allow_blank: true, if: :address_needs_check?
    # Checked when the order is placed or the phone changes, so older orders
    # without a valid phone can still be edited or cancelled.
    validates :phone, presence: { message: "is required for delivery" }, if: -> { delivery? && phone_needs_check? }
    validate :phone_format, if: :phone_needs_check?
    validate :date_present, unless: :delivery?
    validates :status, inclusion: { in: STATUSES }
    validates :status, exclusion: { in: %w[shipped], message: "can only be shipped for delivery orders" }, unless: :delivery?
    validates :status, exclusion: { in: %w[picked_up], message: "can only be picked up for pickup orders" }, if: -> { delivery? && will_save_change_to_status? }
    validates :email, format: { with: URI::MailTo::EMAIL_REGEXP, message: "doesn't look right" }, allow_blank: true
    # Only checked when the date is set or changed, so old orders can still be
    # cancelled or marked picked up after their pickup date has passed.
    validate :pickup_date_not_in_past, if: :will_save_change_to_pickup_date?

    # Builds an unpaid order from the user's cart. What was ordered leaves the cart
    # once it's paid for (see mark_paid!), so backing out of payment keeps it.
    def self.place_from_cart!(user, attrs, expected_subtotal: nil)
        cart = user.cart_items.includes(:baked_good).to_a
        order = user.orders.new(attrs)
        order.status = "awaiting_payment"
        if order.delivery?
            order.pickup_date = nil  # delivery gets a 5-7 business day estimate (shown by the client) instead of a chosen date
        else
            order.delivery_address = nil
            ADDRESS_PARTS.each { |part| order[part] = nil }
        end
        if cart.empty?
            order.errors.add(:base, "Your cart is empty")
            raise ActiveRecord::RecordInvalid, order
        end
        check_seen_subtotal!(cart.sum { |i| i.baked_good.price * i.quantity }, expected_subtotal)

        transaction do
            cart.each do |item|
                order.order_items.build(
                    baked_good: item.baked_good,
                    name: item.baked_good.name,
                    price: item.baked_good.price,
                    quantity: item.quantity
                )
            end
            order.apply_totals(order.order_items.sum { |i| i.price * i.quantity })
            order.save!
        end
        order
    end

    # Called once the first payment succeeds.
    def mark_paid!
        return unless status == "awaiting_payment"
        transaction do
            update!(status: "pending", unseen_by_admin: true)
            remove_from_cart!
            # Any other unpaid checkout for this cart is now stale.
            user.orders.where(status: "awaiting_payment").where.not(id: id).find_each do |other|
                StripePayments.expire_pending_sessions!(other)
                other.update!(status: "expired")
            end
        end
    end

    # Money actually held for this order: card payments minus refunds, in cents.
    def paid_cents
        payments.charges.succeeded.sum(:amount_cents) - payments.refunds.succeeded.sum(:amount_cents)
    end

    def refunded_cents
        payments.refunds.succeeded.sum(:amount_cents)
    end

    # Orders placed before card payments existed have no payments and are paid at pickup/delivery.
    def paid_by_card?
        payments.charges.succeeded.exists?
    end

    def delivery?
        fulfillment == "delivery"
    end

    # Customers can reschedule, edit or cancel only until the order is ready.
    def changeable?
        status == "pending"
    end

    def workflow
        delivery? ? DELIVERY_WORKFLOW : PICKUP_WORKFLOW
    end

    # The admin moves the order along (or back) its workflow. Cancelled or unpaid
    # orders can't be changed here; cancelling goes through cancel! for the refund.
    def admin_update_status!(new_status)
        transaction do
            lock!
            unless workflow.include?(status)
                errors.add(:base, "This order's status can't be changed because it's #{status.humanize.downcase}")
                raise ActiveRecord::RecordInvalid, self
            end
            unless workflow.include?(new_status)
                errors.add(:status, "isn't an option for a #{fulfillment} order")
                raise ActiveRecord::RecordInvalid, self
            end
            self.unseen_by_customer = true if new_status != status
            update!(status: new_status)
        end
        self
    end

    def reschedule!(new_date)
        if delivery?
            errors.add(:base, "Delivery orders don't have a date that can be changed")
            raise ActiveRecord::RecordInvalid, self
        end
        ensure_changeable!
        update!(pickup_date: new_date)
    end

    # Takes the address parts: address_line1, address_line2, city, state, zip.
    def update_address!(parts)
        unless delivery?
            errors.add(:base, "Only delivery orders have an address")
            raise ActiveRecord::RecordInvalid, self
        end
        transaction do
            lock!
            ensure_changeable!
            # All parts at once, so a blank apartment line clears the old one.
            update!(ADDRESS_PARTS.index_with { |part| parts[part] })
        end
        self
    end

    # "123 Main St, Apt 4, Chicago, IL 60601"
    def self.format_address(line1, line2, city, state, zip)
        street = [line1, line2].reject(&:blank?).join(", ")
        place = [city, [state, zip].reject(&:blank?).join(" ")].reject(&:blank?).join(", ")
        [street, place].reject(&:blank?).join(", ")
    end

    def self.delivery_fee_for(fulfillment, subtotal)
        fulfillment == "delivery" && subtotal < FREE_DELIVERY_AT ? DELIVERY_FEE : 0
    end

    # Sets the delivery fee and total from the items subtotal.
    def apply_totals(subtotal)
        self.delivery_fee = Order.delivery_fee_for(fulfillment, subtotal)
        self.total = subtotal + delivery_fee
    end

    def subtotal
        total - delivery_fee
    end

    # Cancels the order and refunds everything paid.
    def cancel!
        transaction do
            lock!
            ensure_changeable!
            StripePayments.expire_pending_sessions!(self)
            StripePayments.refund_cents!(self, paid_cents) if paid_cents.positive?
            update!(status: "cancelled")
        end
        self
    end

    # Changes the order's contents, settling the money for card-paid orders:
    #   - total goes down: changes are saved and the difference refunded
    #   - total goes up: nothing changes yet; returns { checkout_url:, amount_due_cents: }
    #     and the changes are saved once the customer pays the difference
    # Returns a hash describing what happened.
    def change_items!(lines, expected_subtotal: nil)
        normalized, new_subtotal = prepare_items(lines)
        ensure_changeable!
        Order.check_seen_subtotal!(new_subtotal, expected_subtotal)
        return { saved: apply_items!(normalized) } unless paid_by_card?

        new_total_cents = (new_subtotal + Order.delivery_fee_for(fulfillment, new_subtotal)) * 100
        diff = new_total_cents - paid_cents

        if diff.positive?
            url = StripePayments.start_difference_checkout!(self, diff, normalized)
            { checkout_url: url, amount_due_cents: diff }
        else
            transaction do
                apply_items!(normalized)
                # An unpaid top-up was priced for the order as it was.
                StripePayments.expire_pending_sessions!(self, kind: "difference")
                StripePayments.refund_cents!(self, -diff) if diff.negative?
            end
            { saved: self, refunded_cents: -diff }
        end
    end

    # Applies lines from prepare_items ([{ baked_good_id:, quantity:, name:, price: }]).
    # Items already on the order keep the price they were ordered at; newly added
    # items get the name and price they were quoted at, which is what was paid.
    def apply_items!(lines)
        wanted = lines.to_h { |l| [l[:baked_good_id].to_i, l[:quantity].to_i] }
        quotes = lines.index_by { |l| l[:baked_good_id].to_i }
        baked_goods = BakedGood.where(id: wanted.keys).index_by(&:id)

        transaction do
            lock!  # so a status change can't slip in between the check and the save
            ensure_changeable!

            existing = order_items.index_by(&:baked_good_id)
            existing.each { |id, item| item.destroy! unless wanted.key?(id) }
            wanted.each do |id, qty|
                if (item = existing[id])
                    item.update!(quantity: qty)
                else
                    bg = baked_goods[id]
                    # Top-ups started before quotes were saved have neither, so fall back to today's.
                    quote = quotes[id]
                    order_items.create!(baked_good: bg, name: quote[:name] || bg.name, price: quote[:price] || bg.price, quantity: qty)
                end
            end

            order_items.reset
            apply_totals(order_items.sum("price * quantity"))
            save!
        end
        self
    end

    # Checks and merges requested lines (a quantity of 0 removes the item).
    # Returns [normalized lines with a name and price quote, new items subtotal in dollars].
    # The quote is the server's own: any name or price in `lines` is ignored.
    def prepare_items(lines)
        wanted = Hash.new(0)
        Array(lines).each do |line|
            id = line[:baked_good_id].to_i
            qty = line[:quantity].to_i
            if qty.negative?
                errors.add(:base, "Quantities can't be negative")
                raise ActiveRecord::RecordInvalid, self
            end
            wanted[id] += qty
        end
        wanted.reject! { |_, qty| qty.zero? }

        if wanted.empty?
            errors.add(:base, "An order needs at least one item. To remove everything, cancel the order instead")
            raise ActiveRecord::RecordInvalid, self
        end

        baked_goods = BakedGood.where(id: wanted.keys).index_by(&:id)
        if baked_goods.size != wanted.size
            errors.add(:base, "One of those items isn't available")
            raise ActiveRecord::RecordInvalid, self
        end
        # Custom items can be removed, but not added or changed: Rachel set them.
        ordered = order_items.to_h { |i| [i.baked_good_id, i.quantity] }
        baked_goods.each_value do |bg|
            if bg.showcase? && !ordered.key?(bg.id)
                errors.add(:base, "One of those items isn't available")
                raise ActiveRecord::RecordInvalid, self
            end
            next unless bg.custom?
            unless ordered.key?(bg.id)
                errors.add(:base, "One of those items isn't available")
                raise ActiveRecord::RecordInvalid, self
            end
            if wanted[bg.id] != ordered[bg.id]
                errors.add(:base, "Custom order quantities can't be changed. Message Rachel instead")
                raise ActiveRecord::RecordInvalid, self
            end
        end

        existing = order_items.index_by(&:baked_good_id)
        normalized = wanted.map do |id, qty|
            source = existing[id] || baked_goods[id]
            { baked_good_id: id, quantity: qty, name: source.name, price: source.price }
        end
        [normalized, normalized.sum { |l| l[:price] * l[:quantity] }]
    end

    # `seen` is the items subtotal the customer's page showed.
    def self.check_seen_subtotal!(actual, seen)
        raise PricesChanged if seen.present? && seen.to_i != actual
    end

    private

    # Takes what was paid for out of the cart. Anything added while paying stays.
    def remove_from_cart!
        ordered = order_items.to_h { |i| [i.baked_good_id, i.quantity] }
        user.cart_items.where(baked_good_id: ordered.keys).each do |item|
            left = item.quantity - ordered[item.baked_good_id]
            left.positive? ? item.update!(quantity: left) : item.destroy!
        end
    end

    def phone_needs_check?
        new_record? || will_save_change_to_phone?
    end

    def showcase_custom_items
        order_items.includes(:baked_good).each do |item|
            item.baked_good&.showcase!
        rescue ActiveRecord::RecordInvalid => e
            Rails.logger.error("[showcase] Couldn't showcase baked good #{item.baked_good_id}: #{e.message}")
        end
    end

    def address_needs_check?
        delivery? && (new_record? || ADDRESS_PARTS.any? { |part| will_save_change_to_attribute?(part) })
    end

    # Trims each part, capitalizes the state and writes "606011234" as "60601-1234",
    # then rebuilds the one-line delivery_address when the parts change.
    def normalize_address
        ADDRESS_PARTS.each { |part| self[part] = self[part].to_s.squish.presence }
        self.state = state&.upcase
        self.zip = zip&.delete(" ")
        self.zip = "#{zip[0, 5]}-#{zip[5, 4]}" if zip&.match?(/\A\d{9}\z/)
        return unless delivery? && (new_record? || ADDRESS_PARTS.any? { |part| will_save_change_to_attribute?(part) })
        self.delivery_address = self.class.format_address(address_line1, address_line2, city, state, zip).presence
    end

    # Accepts US numbers typed with spaces, dashes, dots, parentheses or a
    # leading +1, and stores them as (555) 123-4567.
    PHONE_CHARS = /\A[\d\s().+\-]+\z/
    VALID_US_NUMBER = /\A[2-9]\d{2}[2-9]\d{6}\z/

    def phone_digits
        digits = phone.to_s.gsub(/\D/, "")
        digits.length == 11 && digits.start_with?("1") ? digits[1..] : digits
    end

    def normalize_phone
        self.phone = phone.to_s.strip.presence
        return unless phone && phone.match?(PHONE_CHARS) && phone_digits.match?(VALID_US_NUMBER)
        d = phone_digits
        self.phone = "(#{d[0, 3]}) #{d[3, 3]}-#{d[6, 4]}"
    end

    def phone_format
        return if phone.blank?
        unless phone.match?(PHONE_CHARS) && phone_digits.match?(VALID_US_NUMBER)
            errors.add(:phone, "must be a valid 10-digit US phone number")
        end
    end

    def ensure_changeable!
        return if changeable?
        errors.add(:base, "This order can't be changed because it's #{status.humanize.downcase}")
        raise ActiveRecord::RecordInvalid, self
    end

    # The server runs in UTC, so allow one day of slack for customers whose
    # local "today" is still yesterday in UTC (e.g. US evenings).
    def pickup_date_not_in_past
        errors.add(:base, "#{date_label} can't be in the past") if pickup_date && pickup_date < Date.current.yesterday
    end

    def date_present
        errors.add(:base, "#{date_label} can't be blank") if pickup_date.blank?
    end

    def date_label
        delivery? ? "Delivery date" : "Pickup date"
    end
end
