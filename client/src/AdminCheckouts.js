import React, { useState, useEffect } from 'react'
import Modal from './Modal'
import OrderTotals from './OrderTotals'
import { formatDate } from './orderRules'

function startedAt(iso) {
    const d = new Date(iso)
    return `${formatDate(iso)} at ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
}

function firstName(name) {
    return (name || '').trim().split(/\s+/)[0] || 'there'
}

function draftMessage(checkout) {
    const items = checkout.order_items.map(i => `${i.quantity} × ${i.name}`).join(', ')
    return `Hi ${firstName(checkout.name)}! I noticed you started an order (${items}) but didn't get to finish checking out. ` +
        `Is there anything I can help with? Your items are still waiting for you.\n\n– Rachel`
}

// Opens Rachel's own email app or Messages with the customer's address and her
// message filled in; she sends it from there.
function openMessage(method, checkout, subject, body) {
    if (method === 'email') {
        const query = `subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
        window.location.href = `mailto:${checkout.email}?${query}`
    } else {
        // "?&body=" works on both iPhone and Android.
        window.location.href = `sms:${checkout.phone.replace(/[^\d+]/g, '')}?&body=${encodeURIComponent(body)}`
    }
}

// "Reach out" button plus the popup for writing the customer a note.
function ReachOut({ checkout }) {
    const [open, setOpen] = useState(false)
    const [method, setMethod] = useState('email')
    const [subject, setSubject] = useState('')
    const [body, setBody] = useState('')
    const [sent, setSent] = useState(false)

    function show() {
        setMethod('email')
        setSubject('Your Rachel Ate It! order')
        setBody(draftMessage(checkout))
        setSent(false)
        setOpen(true)
    }

    useEffect(() => {
        if (!open) return
        const onKey = e => { if (e.key === 'Escape') setOpen(false) }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
    }, [open])

    function send(e) {
        e.preventDefault()
        openMessage(method, checkout, subject, body)
        setSent(true)
    }

    const titleId = `reach-out-title-${checkout.id}`
    const to = method === 'email' ? checkout.email : checkout.phone
    return (
        <>
            <button type='button' className='order-action-button reach-out-button' onClick={show}>Reach out</button>
            <Modal open={open}>
                <form onSubmit={send} className='reschedule-modal reach-out-modal' role='dialog' aria-labelledby={titleId}>
                    <h3 id={titleId}>Reach out to {checkout.name}</h3>
                    <div className='reach-out-methods' role='radiogroup' aria-label='Send by'>
                        <label className={method === 'email' ? 'active' : ''}>
                            <input type='radio' name={`method-${checkout.id}`} value='email'
                                checked={method === 'email'} onChange={() => setMethod('email')} />
                            Email
                        </label>
                        <label className={`${method === 'text' ? 'active' : ''}${checkout.phone ? '' : ' disabled'}`}
                            title={checkout.phone ? undefined : 'No phone number on this checkout'}>
                            <input type='radio' name={`method-${checkout.id}`} value='text' disabled={!checkout.phone}
                                checked={method === 'text'} onChange={() => setMethod('text')} />
                            Text
                        </label>
                    </div>
                    <p className='reschedule-current'>To: {to}</p>
                    {method === 'email' && (
                        <label className='address-modal-field'>
                            Subject
                            <input type='text' value={subject} onChange={e => setSubject(e.target.value)} required />
                        </label>
                    )}
                    <label className='address-modal-field'>
                        Message
                        <textarea rows='7' value={body} onChange={e => setBody(e.target.value)} required autoFocus />
                    </label>
                    {sent && (
                        <p className='reach-out-hint'>
                            {method === 'email' ? 'Your email app' : 'Messages'} should have opened with this message. Press send there.
                        </p>
                    )}
                    <button type='submit' className='cart-checkout' disabled={!body.trim()}>
                        {method === 'email' ? 'Open in email' : 'Open in Messages'}
                    </button>
                    <button type='button' className='order-action-link' onClick={() => setOpen(false)}>
                        {sent ? 'Done' : 'Never mind'}
                    </button>
                </form>
            </Modal>
        </>
    )
}

// Customers who got to the payment page but never paid, newest first, so the
// admin can follow up. Read-only.
function AdminCheckouts() {
    const [checkouts, setCheckouts] = useState(null)
    const [error, setError] = useState("")

    useEffect(() => {
        fetch('/admin/checkouts')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(setCheckouts)
        .catch(() => setError("Couldn't load started checkouts."))
    }, [])

    return (
        <div className='account-orders admin-checkouts'>
            <h3>Started Checkout</h3>
            <p className='admin-section-hint'>Customers who reached the payment page but didn't pay.</p>
            {checkouts === null ? (
                <p>{error || "Loading..."}</p>
            ) : checkouts.length === 0 ? (
                <p>No unfinished checkouts right now.</p>
            ) : (
                <div className='order-list'>
                    {checkouts.map(c => (
                        <div key={c.id} className='order-card checkout-card'>
                            <div className='order-card-header'>
                                <div>
                                    <span className='order-number'>{c.name}</span>
                                    {c.username && <span className='order-dates'> ({c.username})</span>}<br />
                                    <span className='order-dates'>Started {startedAt(c.created_at)}</span>
                                </div>
                                <div className='checkout-card-actions'>
                                    <ReachOut checkout={c} />
                                    <span className='order-status order-status-unpaid'>Not paid</span>
                                </div>
                            </div>
                            <p className='order-customer'>
                                <a href={`mailto:${c.email}`}>{c.email}</a>
                                {c.phone && <> · <a href={`tel:${c.phone}`}>{c.phone}</a></>}
                            </p>
                            <ul className='checkout-summary-list'>
                                {c.order_items.map(item => (
                                    <li key={item.id}>
                                        <span>{item.quantity} × {item.name}</span>
                                        <span>${item.price * item.quantity}</span>
                                    </li>
                                ))}
                            </ul>
                            <p className='order-notes'>
                                {c.fulfillment === 'delivery' ? 'Delivery' : `Pickup ${formatDate(c.pickup_date)}`}
                            </p>
                            {c.fulfillment === 'delivery' && c.delivery_address && (
                                <p className='order-notes order-address'>Deliver to: {c.delivery_address}</p>
                            )}
                            {c.notes && <p className='order-notes'>Notes: {c.notes}</p>}
                            <OrderTotals fulfillment={c.fulfillment} subtotal={c.subtotal} fee={c.delivery_fee} className='order-total' />
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

export default AdminCheckouts
