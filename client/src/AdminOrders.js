import React, { useState, useEffect, useRef } from 'react'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import OrderTotals from './OrderTotals'
import { formatDate, whenText, money, statusLabel } from './orderRules'

// One tab per order status, in workflow order. "Finished" is split by how the
// order goes out: pickup orders wait for the customer, delivery orders need shipping.
const statusTab = (status, fulfillment) => ({
    key: fulfillment ? `${status}-${fulfillment}` : status,
    label: statusLabel({ fulfillment }, status),
    matches: o => o.status === status && (!fulfillment || o.fulfillment === fulfillment),
})

const FILTERS = [
    { key: 'all', label: 'All', matches: () => true },
    statusTab('pending'),
    statusTab('in_progress'),
    statusTab('ready', 'pickup'),
    statusTab('ready', 'delivery'),
    // Picked up (pickup orders) and shipped (delivery orders) are both done.
    { key: 'completed', label: 'Completed', matches: o => ['picked_up', 'shipped'].includes(o.status) },
    statusTab('cancelled'),
]

function paymentText(order) {
    if (!order.paid_by_card) return `To be paid at ${order.fulfillment === 'delivery' ? 'delivery' : 'pickup'}`
    if (order.status === 'cancelled') return `Refunded ${money(order.refunded)} to customer's card`
    const refunded = order.refunded > 0 ? ` · ${money(order.refunded)} refunded` : ''
    return `Paid ${money(order.paid)} by card${refunded}`
}

// The order's status badge. Clicking it opens a menu of the statuses the order
// can move to (the server sends them as status_options); picking one saves it.
function StatusPicker({ order, onUpdated }) {
    const [anchor, setAnchor] = useState(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    const badgeClass = `order-status order-status-${order.status}`

    if (!order.status_options || order.status_options.length === 0) {
        return <span className={badgeClass}>{statusLabel(order)}</span>
    }

    function choose(status) {
        setAnchor(null)
        if (status === order.status) return
        setBusy(true)
        setError("")
        fetch(`/admin/orders/${order.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status }),
        })
        .then(r => r.json().then(data => ({ ok: r.ok, data })))
        .then(({ ok, data }) => {
            if (!ok) throw new Error([].concat(data.errors || "Couldn't change the status.").join(" "))
            onUpdated(data)
        })
        .catch(err => setError(err.message || "Couldn't change the status."))
        .finally(() => setBusy(false))
    }

    const menuId = `status-menu-${order.id}`
    return (
        <div className='status-picker'>
            <button type='button' className={`${badgeClass} status-picker-button`} disabled={busy}
                aria-haspopup='menu' aria-controls={anchor ? menuId : undefined} aria-expanded={Boolean(anchor)}
                aria-label={`Status: ${statusLabel(order)}. Change status`}
                onClick={e => setAnchor(e.currentTarget)}>
                {busy ? 'Saving…' : statusLabel(order)} <span aria-hidden='true'>▾</span>
            </button>
            <Menu id={menuId} anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
                {order.status_options.map(status => (
                    <MenuItem key={status} selected={status === order.status} onClick={() => choose(status)}
                        sx={{ fontFamily: 'Cormorant SC, serif', fontWeight: 'bold', color: '#1D6947' }}>
                        {status === order.status ? '✓ ' : ''}{statusLabel(order, status)}
                    </MenuItem>
                ))}
            </Menu>
            {error && <span className='status-picker-error' role='alert'>{error}</span>}
        </div>
    )
}

// Every placed order across all customers, for the shop admin.
function AdminOrders({ newCount = 0, onSeen }) {
    const [orders, setOrders] = useState(null)
    const [error, setError] = useState("")
    const [filter, setFilter] = useState('all')

    // Loads on arrival, and again when an order comes in while the page is open.
    const loaded = useRef(false)
    useEffect(() => {
        if (loaded.current && newCount === 0) return
        loaded.current = true
        fetch('/admin/orders')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(fresh => {
            // Keep the "New" tags from earlier loads until she leaves the page.
            setOrders(old => {
                const tagged = new Set((old || []).filter(o => o.new_order).map(o => o.id))
                return fresh.map(o => tagged.has(o.id) ? { ...o, new_order: true } : o)
            })
            onSeen?.()
        })
        .catch(() => setError("Couldn't load orders."))
    }, [newCount, onSeen])

    function replaceOrder(updated) {
        setOrders(orders => orders.map(o => o.id === updated.id ? { ...updated, new_order: o.new_order } : o))
    }

    const current = FILTERS.find(f => f.key === filter)
    const shown = orders ? orders.filter(current.matches) : []

    return (
        <div className='account-orders admin-orders'>
            <h3>All Orders</h3>
            {orders === null ? (
                <p>{error || "Loading..."}</p>
            ) : (
                <>
                    <div className='admin-order-filters' role='tablist'>
                        {FILTERS.map(f => (
                            <button key={f.key} role='tab' aria-selected={filter === f.key}
                                className={`admin-order-filter${filter === f.key ? ' active' : ''}`}
                                onClick={() => setFilter(f.key)}>
                                {f.label} ({orders.filter(f.matches).length})
                            </button>
                        ))}
                    </div>
                    {shown.length === 0 ? (
                        <p>{current.key === 'all' ? 'No orders yet.' : `No orders are “${current.label}” right now.`}</p>
                    ) : (
                        <div className='order-list'>
                            {shown.map(order => (
                                <div key={order.id} className='order-card'>
                                    <div className='order-card-header'>
                                        <div>
                                            <span className='order-number'>Order #{order.id}</span>
                                            {order.new_order && <span className='custom-badge custom-badge-inline'>New</span>}<br />
                                            <span className='order-dates'>
                                                {[`Placed ${formatDate(order.created_at)}`, whenText(order)].filter(Boolean).join(' · ')}
                                            </span>
                                        </div>
                                        <StatusPicker order={order} onUpdated={replaceOrder} />
                                    </div>
                                    <p className='order-customer'>
                                        <strong>{order.name}</strong>
                                        {order.username && <> ({order.username})</>}<br />
                                        <a href={`mailto:${order.email}`}>{order.email}</a>
                                        {order.phone && <> · <a href={`tel:${order.phone}`}>{order.phone}</a></>}
                                    </p>
                                    <ul className='checkout-summary-list'>
                                        {order.order_items.map(item => (
                                            <li key={item.id}>
                                                <span>{item.quantity} × {item.name}{item.custom && <span className='custom-badge custom-badge-inline'>Custom</span>}</span>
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
                                </div>
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    )
}

export default AdminOrders
