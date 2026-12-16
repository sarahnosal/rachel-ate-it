import React from 'react'
import { Link } from 'react-router-dom'
import OrderTotals from './OrderTotals'
import { DELIVERY_ESTIMATE, deliveryEstimate } from './orderRules'

function longDate(isoDate) {
    return new Date(isoDate + 'T00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
}

// "Thank you" page shown after an order is paid for.
function OrderConfirmation({ order }) {
    const delivery = order.fulfillment === 'delivery'
    return (
        <div className='cart checkout'>
            <h2 id='food-title'>Thank you, {order.name}!</h2>
            <div className='checkout-confirmation'>
                <p>Your order #{order.id} is in. {delivery
                    ? <>It should arrive in {DELIVERY_ESTIMATE}, around <strong>{deliveryEstimate(order.created_at)}</strong>, at:</>
                    : <>We'll have it ready for pickup on <strong>{longDate(order.pickup_date)}</strong>.</>}
                </p>
                {delivery && <p className='checkout-address'>{order.delivery_address}</p>}
                <ul className='checkout-summary-list'>
                    {order.order_items.map(item => (
                        <li key={item.id}>
                            <span>{item.quantity} × {item.name}</span>
                            <span>${item.price * item.quantity}</span>
                        </li>
                    ))}
                </ul>
                <OrderTotals fulfillment={order.fulfillment} subtotal={order.subtotal} fee={order.delivery_fee} />
                <p className='checkout-paid'>✓ Paid ${order.paid} by card.</p>
                <p><Link to='/account'>View your orders</Link> · <Link to='/made-it'>Keep browsing</Link></p>
            </div>
        </div>
    )
}

export default OrderConfirmation
