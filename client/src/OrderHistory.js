import React, { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useHistory } from 'react-router-dom'
import Modal from './Modal'
import Calendar from './Calendar'
import EditOrderItems from './EditOrderItems'
import OrderTotals from './OrderTotals'
import { formatDate, whenText, money, paymentText, statusLabel } from './orderRules'
import { itemPath } from './Cart'
import AddressFields, { addressFrom, isAddressComplete, ADDRESS_PARTS } from './AddressFields'



// Local date as YYYY-MM-DD, for the date picker's minimum.
function today() {
    const d = new Date()
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
    return d.toISOString().slice(0, 10)
}

// Reschedule / edit items / cancel controls for an order that's still pending.
function OrderActions({ order, onUpdated, onNotice }) {
    // Which popup is open: null, 'reschedule', 'items', 'address' or 'cancel'.
    const [dialog, setDialog] = useState(null)
    const [date, setDate] = useState(order.pickup_date)
    const [address, setAddress] = useState(() => addressFrom(order))
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    // Bumped when the server says prices changed, so the items popup reloads them.
    const [pricesVersion, setPricesVersion] = useState(0)

    // Cancelling removes these controls, so skip state updates once unmounted.
    const mounted = useRef(true)
    useEffect(() => () => { mounted.current = false }, [])

    function send(url, body) {
        setBusy(true)
        setError("")
        return fetch(url, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: body && JSON.stringify(body),
        })
        .then(r => r.json().then(data => ({ ok: r.ok, data })))
        .then(({ ok, data }) => {
            if (!ok) throw new Error([].concat(data.errors || "Something went wrong.").join(" "))
            onUpdated(data)
            return data
        })
        .catch(err => {
            if (mounted.current) setError(err.message || "Something went wrong.")
            throw err
        })
        .finally(() => { if (mounted.current) setBusy(false) })
    }

    function openDialog(name) {
        setDate(order.pickup_date)
        setAddress(addressFrom(order))
        setError("")
        setDialog(name)
    }

    function closeDialog() {
        setDialog(null)
        setError("")
    }

    // Escape closes whichever popup is open.
    useEffect(() => {
        if (!dialog) return
        function onKey(e) {
            // Escape inside an open dropdown menu should just close the menu.
            if (e.target.closest && e.target.closest('.MuiPopover-root')) return
            if (e.key === 'Escape' && !busy) closeDialog()
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
    }, [dialog, busy])

    function saveDate(e) {
        e.preventDefault()
        send(`/orders/${order.id}`, { pickup_date: date })
        .then(() => setDialog(null))
        .catch(() => {})
    }

    function saveAddress(e) {
        e.preventDefault()
        send(`/orders/${order.id}/address`, address)
        .then(() => setDialog(null))
        .catch(() => {})
    }

    // Paid orders: a lower total is refunded right away; a higher one sends the
    // customer to Stripe to pay the difference, and the changes save once paid.
    function saveItems(items, expectedSubtotal) {
        setBusy(true)
        setError("")
        fetch(`/orders/${order.id}/items`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items, expected_subtotal: expectedSubtotal }),
        })
        .then(r => r.json().then(data => ({ ok: r.ok, data })))
        .then(({ ok, data }) => {
            if (data.price_changed) setPricesVersion(v => v + 1)
            if (!ok) throw new Error([].concat(data.errors || "Something went wrong.").join(" "))
            if (data.checkout_url) {
                window.location.assign(data.checkout_url)
                return
            }
            onUpdated(data.order)
            if (data.refunded_cents > 0) onNotice(`Order #${order.id} updated. ${money(data.refunded_cents / 100)} is on its way back to your card.`)
            setDialog(null)
            setBusy(false)
        })
        .catch(err => {
            setError(err.message || "Something went wrong.")
            setBusy(false)
        })
    }

    // On success the order is no longer changeable, so these controls (and the popup) go away.
    function cancelOrder() {
        send(`/orders/${order.id}/cancel`)
        .then(updated => {
            // `refunded` is the lifetime total, so only announce what this cancel sent back.
            const refundedNow = updated.refunded - (order.refunded || 0)
            onNotice(refundedNow > 0
                ? `Order #${order.id} cancelled. ${money(refundedNow)} is on its way back to your card.`
                : `Order #${order.id} cancelled.`)
        })
        .catch(() => {})
    }

    return (
        <div className='order-actions'>
            {order.fulfillment !== 'delivery' && (
                <button className='order-action-button' disabled={busy} onClick={() => openDialog('reschedule')}>Change pickup date</button>
            )}
            <button className='order-action-button' disabled={busy} onClick={() => openDialog('items')}>Edit items</button>
            {order.fulfillment === 'delivery' && (
                <button className='order-action-button' disabled={busy} onClick={() => openDialog('address')}>Change address</button>
            )}
            <button className='order-action-link' disabled={busy} onClick={() => openDialog('cancel')}>Cancel order</button>

            {order.fulfillment !== 'delivery' && (
                <Modal open={dialog === 'reschedule'}>
                    <form onSubmit={saveDate} className='reschedule-modal' role='dialog' aria-labelledby={`reschedule-title-${order.id}`}>
                        <h3 id={`reschedule-title-${order.id}`}>Change pickup date</h3>
                        <p className='reschedule-current'>Order #{order.id} · currently {formatDate(order.pickup_date)}</p>
                        <Calendar value={date} onChange={setDate} min={today()} highlight={order.pickup_date} />
                        <p className='reschedule-selected'>
                            {date === order.pickup_date ? 'Pick a new date' : `New pickup date: ${formatDate(date)}`}
                        </p>
                        {error && <p className='checkout-errors'>{error}</p>}
                        <button type='submit' className='cart-checkout' disabled={busy || date === order.pickup_date}>
                            {busy ? 'Saving...' : 'Save new date'}
                        </button>
                        <button type='button' className='order-action-link' disabled={busy} onClick={closeDialog}>Never mind</button>
                    </form>
                </Modal>
            )}

            <Modal open={dialog === 'items'}>
                <EditOrderItems pricesVersion={pricesVersion} order={order} busy={busy} error={error} onSave={saveItems} onClose={closeDialog} />
            </Modal>

            <Modal open={dialog === 'address'}>
                <form onSubmit={saveAddress} className='reschedule-modal address-modal' role='dialog' aria-labelledby={`address-title-${order.id}`}>
                    <h3 id={`address-title-${order.id}`}>Change delivery address</h3>
                    <p className='reschedule-current'>Order #{order.id} · {whenText(order)}</p>
                    {order.delivery_address && (
                        <p className='address-modal-current'>Now: {order.delivery_address}</p>
                    )}
                    <AddressFields address={address} autoFocus
                        onChange={(part, value) => setAddress(a => ({ ...a, [part]: value }))} />
                    {error && <p className='checkout-errors'>{error}</p>}
                    <button type='submit' className='cart-checkout'
                        disabled={busy || !isAddressComplete(address) || ADDRESS_PARTS.every(p => address[p].trim() === (order[p] || ''))}>
                        {busy ? 'Saving...' : 'Save address'}
                    </button>
                    <button type='button' className='order-action-link' disabled={busy} onClick={closeDialog}>Never mind</button>
                </form>
            </Modal>

            <Modal open={dialog === 'cancel'}>
                <div className='reschedule-modal cancel-modal' role='alertdialog' aria-labelledby={`cancel-title-${order.id}`}>
                    <h3 id={`cancel-title-${order.id}`}>Cancel this order?</h3>
                    <p className='reschedule-current'>Order #{order.id} · {whenText(order)}</p>
                    <div className='cancel-modal-summary'>
                        <ul className='checkout-summary-list'>
                            {order.order_items.map(item => (
                                <li key={item.id}>
                                    <span>{item.quantity} × {item.name}</span>
                                    <span>${item.price * item.quantity}</span>
                                </li>
                            ))}
                        </ul>
                        <OrderTotals fulfillment={order.fulfillment} subtotal={order.subtotal} fee={order.delivery_fee} className='order-total' />
                    </div>
                    {order.paid_by_card && order.paid > 0 && (
                        <p className='cancel-modal-refund'>You'll get a full refund of {money(order.paid)} to your card.</p>
                    )}
                    <p className='cancel-modal-warning'>This can't be undone.</p>
                    {error && <p className='checkout-errors'>{error}</p>}
                    <button type='button' className='cart-checkout' disabled={busy} onClick={closeDialog}>No, keep my order</button>
                    <button type='button' className='order-action-link' disabled={busy} onClick={cancelOrder}>
                        {busy ? 'Cancelling...' : 'Yes, cancel order'}
                    </button>
                </div>
            </Modal>
        </div>
    )
}

function OrderHistory({ hasUpdates, onSeen }) {
    const [orders, setOrders] = useState(null)
    const [error, setError] = useState("")
    const [notice, setNotice] = useState("")
    const location = useLocation()
    const history = useHistory()

    const loaded = useRef(false)
    const loadOrders = () => fetch('/orders')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(fresh => {
            loaded.current = true
            setOrders(fresh)
            onSeen?.()
        })
        .catch(() => setError("Couldn't load your orders."))

    // Rachel changed a status while this page was open.
    useEffect(() => {
        if (hasUpdates && loaded.current) loadOrders()
    // loadOrders is new on every render; only a new update should reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hasUpdates])

    useEffect(() => {
        const params = new URLSearchParams(location.search)
        const sessionId = params.get('payment_session')
        if (params.get('payment') === 'cancelled') {
            setNotice("Payment cancelled. Your order wasn't changed and you weren't charged.")
            history.replace('/account')
        }
        if (!sessionId) {
            loadOrders()
            return
        }
        // Back from paying the difference for added items: confirm it, then show the updated order.
        history.replace('/account')
        fetch(`/orders/confirm_payment?session_id=${encodeURIComponent(sessionId)}`)
        .then(r => r.json().then(data => ({ ok: r.ok, data })))
        .then(({ ok, data }) => {
            if (ok && data.refunded) {
                setNotice(`Your order couldn't be changed, so ${money(data.amount_cents / 100)} is on its way back to your card.`)
            } else if (ok && data.payment_status === 'succeeded') {
                setNotice(`Thanks! You paid ${money(data.amount_cents / 100)} and your changes to order #${data.order.id} are saved.`)
            } else if (ok && data.payment_status === 'pending') {
                setNotice("Your payment is still processing. Your order will update once it goes through.")
            } else {
                setNotice("That payment didn't go through, so your order wasn't changed.")
            }
        })
        .catch(() => setNotice("We couldn't confirm your payment yet. Refresh in a minute to see your order."))
        .finally(loadOrders)
    // Runs once on arrival; history.replace clears the query afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    function replaceOrder(updated) {
        setOrders(orders => orders.map(o => o.id === updated.id ? updated : o))
    }

    return (
        <div className='account-orders'>
            <h3>Your Orders</h3>
            {notice && <p className='checkout-notice order-notice'>{notice}</p>}
            {orders === null ? (
                <p>{error || "Loading..."}</p>
            ) : orders.length === 0 ? (
                <p>You haven't placed any orders yet. <Link to='/made-it'>Find something sweet!</Link></p>
            ) : (
                <div className='order-list'>
                    {orders.map(order => (
                        <div key={order.id} className='order-card'>
                            <div className='order-card-header'>
                                <div>
                                    <span className='order-number'>Order #{order.id}</span><br />
                                    <span className='order-dates'>
                                        {[`Placed ${formatDate(order.created_at)}`, whenText(order)].filter(Boolean).join(' · ')}
                                    </span>
                                </div>
                                <span className={`order-status order-status-${order.status}`}>
                                    {statusLabel(order)}
                                </span>
                            </div>
                            <ul className='checkout-summary-list'>
                                {order.order_items.map(item => (
                                    <li key={item.id}>
                                        <Link to={itemPath(item)}>{item.quantity} × {item.name}</Link>
                                        <span>${item.price * item.quantity}</span>
                                    </li>
                                ))}
                            </ul>
                            {order.fulfillment === 'delivery' && order.delivery_address && (
                                <p className='order-notes order-address'>Deliver to: {order.delivery_address}</p>
                            )}
                            {order.notes && <p className='order-notes'>Notes: {order.notes}</p>}
                            <OrderTotals fulfillment={order.fulfillment} subtotal={order.subtotal} fee={order.delivery_fee} className='order-total' />
                            <p className='order-payment'>{paymentText(order)}</p>
                            {order.changeable && <OrderActions order={order} onUpdated={replaceOrder} onNotice={setNotice} />}
                            <Link to={`/messages/new?order_id=${order.id}`} className='order-message-link'>
                                Message Rachel about this order
                            </Link>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

export default OrderHistory
