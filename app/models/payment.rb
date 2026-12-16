class Payment < ApplicationRecord
    belongs_to :order

    KINDS = %w[order difference refund].freeze
    STATUSES = %w[pending succeeded expired failed].freeze

    validates :kind, inclusion: { in: KINDS }
    validates :status, inclusion: { in: STATUSES }
    validates :amount_cents, numericality: { only_integer: true, greater_than: 0 }

    scope :succeeded, -> { where(status: "succeeded") }
    scope :charges, -> { where(kind: %w[order difference]) }
    scope :refunds, -> { where(kind: "refund") }
    scope :pending, -> { where(status: "pending") }

    def charge?
        kind != "refund"
    end

    def refundable_cents
        charge? && status == "succeeded" ? amount_cents - refunded_cents : 0
    end
end
