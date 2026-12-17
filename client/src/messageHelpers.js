// Helpers shared by the messaging pages.

export const MAX_SUBJECT = 120 // mirrors Conversation::MAX_SUBJECT
export const MAX_BODY = 5000 // mirrors Message::MAX_BODY

// "3:45 PM" today, "Dec 15" this year, "Dec 15, 2025" before that.
export function messageTime(iso) {
    const date = new Date(iso)
    const now = new Date()
    if (date.toDateString() === now.toDateString()) {
        return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    }
    const options = { month: 'short', day: 'numeric' }
    if (date.getFullYear() !== now.getFullYear()) options.year = 'numeric'
    return date.toLocaleDateString(undefined, options)
}

// "Dec 15, 3:45 PM", for each message in a thread.
export function fullMessageTime(iso) {
    return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

// What a conversation is about, if anything: "Vanilla Cake" or "Order #12".
export function aboutText(conversation) {
    if (conversation.baked_good) return conversation.baked_good.name
    if (conversation.order_id) return `Order #${conversation.order_id}`
    return null
}

// Turns a failed response into a list of messages to show.
export function errorsFrom(data, fallback) {
    return [].concat(data?.errors || fallback)
}
