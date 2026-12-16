import React from 'react'
import { FREE_DELIVERY_AT } from './orderRules'

// Subtotal / delivery fee / total block. Pickup orders show just the total.
// `previousTotal` (optional) is shown crossed out next to the new total.
function OrderTotals({ fulfillment, subtotal, fee, showFreeHint, previousTotal, className = 'cart-total' }) {
    const total = subtotal + fee
    const delivery = fulfillment === 'delivery'
    const totalLine = (
        <p className={className}>
            {previousTotal !== undefined && previousTotal !== total && <span className='edit-items-old-total'>${previousTotal}</span>}
            Total: ${total}
        </p>
    )

    if (!delivery) return totalLine

    const toFree = FREE_DELIVERY_AT - subtotal
    return (
        <div className='order-totals'>
            <ul className='order-totals-rows'>
                <li><span>Subtotal</span><span>${subtotal}</span></li>
                <li><span>Delivery fee</span><span>{fee === 0 ? 'Free' : `$${fee}`}</span></li>
            </ul>
            {showFreeHint && (
                <p className='order-totals-hint'>
                    {fee === 0
                        ? `Free delivery on orders of $${FREE_DELIVERY_AT} or more!`
                        : `Add $${toFree} more for free delivery.`}
                </p>
            )}
            {totalLine}
        </div>
    )
}

export default OrderTotals
