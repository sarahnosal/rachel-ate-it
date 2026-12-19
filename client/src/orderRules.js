// Mirrors the rules in app/models/order.rb so the page can show the right
// fee and catch bad phone numbers before sending. The server has the final say.

export const DELIVERY_FEE = 10
export const FREE_DELIVERY_AT = 200 // items of this much or more get free delivery

export function deliveryFee(fulfillment, subtotal) {
    return fulfillment === 'delivery' && subtotal < FREE_DELIVERY_AT ? DELIVERY_FEE : 0
}

// US numbers, typed with spaces, dashes, dots, parentheses or a leading +1.
export function isValidPhone(phone) {
    if (!/^[\d\s().+-]+$/.test(phone)) return false
    let digits = phone.replace(/\D/g, '')
    if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1)
    return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits)
}

// Formats a US number as it's typed: "(555", "(555) 123", "(555) 123-4567". A leading
// 1 (the country code) is dropped, and anything past 10 digits is cut off. Never ends
// in a separator, so Backspace always removes a digit.
export function formatPhone(value) {
    let digits = String(value || '').replace(/\D/g, '')
    if (digits.startsWith('1')) digits = digits.slice(1)
    digits = digits.slice(0, 10)
    if (digits.length === 0) return ''
    if (digits.length <= 3) return `(${digits}`
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
}

// Where the cursor goes in `formatted` to sit just after the same number of digits as before.
export function caretAfterDigits(formatted, digitCount) {
    if (digitCount <= 0) return formatted.startsWith('(') ? 1 : 0
    let seen = 0
    for (let i = 0; i < formatted.length; i++) {
        if (/\d/.test(formatted[i]) && ++seen === digitCount) return i + 1
    }
    return formatted.length
}

export const PHONE_ERROR = 'Phone must be a valid 10-digit US phone number'

// Delivery arrives 5-7 business days (Mon-Fri) after the order is placed.
export const DELIVERY_ESTIMATE = '5–7 business days'

function addBusinessDays(date, days) {
    const d = new Date(date)
    while (days > 0) {
        d.setDate(d.getDate() + 1)
        if (d.getDay() !== 0 && d.getDay() !== 6) days--
    }
    return d
}

// "December 22 – 24" or "December 30 – January 1", from Date objects or "YYYY-MM-DD" strings.
export function formatDateRange(from, to) {
    const toDate = v => typeof v === 'string' ? new Date(v + 'T00:00') : v
    const a = toDate(from), b = toDate(to)
    const month = d => d.toLocaleDateString(undefined, { month: 'long' })
    const left = `${month(a)} ${a.getDate()}`
    const right = a.getMonth() === b.getMonth() ? `${b.getDate()}` : `${month(b)} ${b.getDate()}`
    return `${left} – ${right}`
}

// Estimated delivery window for an order placed at `placedAt` (a Date or ISO
// timestamp), counted in the customer's own time zone. Holidays aren't skipped.
export function deliveryEstimate(placedAt = new Date()) {
    const placed = new Date(placedAt)
    return formatDateRange(addBusinessDays(placed, 5), addBusinessDays(placed, 7))
}

export function formatDate(isoDate) {
    if (!isoDate) return ''
    // Date-only strings ("2026-12-17") are parsed as UTC; pin them to local midnight.
    const date = isoDate.length === 10 ? new Date(isoDate + 'T00:00') : new Date(isoDate)
    return date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })
}

// When the customer gets the order: a chosen pickup date, or a delivery estimate.
export function whenText(order) {
    if (order.fulfillment === 'delivery') {
        // Nothing left to estimate once it's on its way or called off.
        if (['cancelled', 'shipped', 'picked_up'].includes(order.status)) return ''
        return `Estimated delivery ${deliveryEstimate(order.created_at)}`
    }
    return `Pickup ${formatDate(order.pickup_date)}`
}

// $110 or $12.50
export function money(amount) {
    const n = Number(amount)
    return `$${Number.isInteger(n) ? n : n.toFixed(2)}`
}

// How the order is (or will be) paid for, for the order card.
export function paymentText(order) {
    if (!order.paid_by_card) return `Pay at ${order.fulfillment === 'delivery' ? 'delivery' : 'pickup'}`
    if (order.status === 'cancelled') return `Refunded ${money(order.refunded)} to your card`
    const refunded = order.refunded > 0 ? ` · ${money(order.refunded)} refunded` : ''
    return `Paid ${money(order.paid)} by card${refunded}`
}

// Order status names, shown to customers and the admin. Mirrors Order::STATUSES.
const STATUS_LABELS = {
    pending: 'Order Placed',
    in_progress: 'In Progress',
    ready: 'Finished – Awaiting Pickup',
    shipped: 'Shipped',
    picked_up: 'Picked Up',
    cancelled: 'Cancelled',
}

const DELIVERY_STATUS_LABELS = {
    ...STATUS_LABELS,
    ready: 'Finished – Preparing for Delivery',
    picked_up: 'Completed', // not used for delivery anymore; older orders may still have it
}

export function statusLabel(order, status = order.status) {
    const labels = order.fulfillment === 'delivery' ? DELIVERY_STATUS_LABELS : STATUS_LABELS
    return labels[status] || status
}
