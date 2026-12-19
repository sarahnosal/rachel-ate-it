import React, { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import OrderTotals from './OrderTotals'
import { useRequireLogin } from './LoginPrompt'
import AddressFields, { addressFrom } from './AddressFields'
import { deliveryFee, isValidPhone, formatPhone, caretAfterDigits, PHONE_ERROR, DELIVERY_ESTIMATE, deliveryEstimate } from './orderRules'

// Local date as YYYY-MM-DD, for the date picker's minimum.
function today() {
    const d = new Date()
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
    return d.toISOString().slice(0, 10)
}

// The form with its empty contact fields filled from `last` (GET /orders/contact_details).
function prefill(form, last) {
    const filled = { ...form }
    if (!filled.email && last.email) filled.email = last.email
    // Old orders can hold a phone number that wouldn't pass now; leave those out.
    if (!filled.phone && last.phone && isValidPhone(last.phone)) filled.phone = formatPhone(last.phone)
    // The address goes in whole, never mixed with one they've started typing.
    const parts = Object.keys(addressFrom())
    if (last.address_line1 && parts.every(part => !form[part])) Object.assign(filled, addressFrom(last))
    return filled
}

function Checkout({ user }) {
    const [items, setItems] = useState(null)
    const [loadError, setLoadError] = useState("")
    // Coming back from Stripe without paying (?payment=cancelled) restores what they typed.
    const paymentCancelled = new URLSearchParams(useLocation().search).get('payment') === 'cancelled'
    const [form, setForm] = useState(() => {
        const blank = {
            name: user.name || "",
            email: "",
            phone: "",
            fulfillment: "pickup",
            ...addressFrom(),
            pickup_date: "",
            notes: "",
        }
        try {
            const saved = paymentCancelled && JSON.parse(sessionStorage.getItem('checkoutForm'))
            return saved ? { ...blank, ...saved, phone: formatPhone(saved.phone) } : blank
        } catch {
            return blank
        }
    })
    const [errors, setErrors] = useState([])
    const [submitting, setSubmitting] = useState(false)
    const [phoneTouched, setPhoneTouched] = useState(false)

    // Bumped when the server says prices changed, to reload them.
    const [reload, setReload] = useState(0)
    const requireLogin = useRequireLogin()

    // Fills in their email, phone and address from earlier orders. Anything already
    // typed stays, and so does what was restored after a cancelled payment.
    const restored = useRef(paymentCancelled && sessionStorage.getItem('checkoutForm') !== null)
    useEffect(() => {
        if (restored.current) return
        fetch('/orders/contact_details')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(last => setForm(current => prefill(current, last)))
        .catch(() => {}) // they can still type it
    }, [])

    useEffect(() => {
        fetch('/cart_items')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(setItems)
        .catch(() => setLoadError("Couldn't load your cart."))
    }, [reload])

    function handleChange(e) {
        setForm({ ...form, [e.target.name]: e.target.value })
    }

    // Formats the number as it's typed, keeping the cursor next to the same digit
    // so editing the middle of the number doesn't jump it to the end.
    const phoneInput = useRef(null)
    const phoneCaret = useRef(null)
    function handlePhoneChange(e) {
        const input = e.target
        let digitsBefore = input.value.slice(0, input.selectionStart).replace(/\D/g, '').length
        // formatPhone drops a leading 1; don't count it twice.
        if (input.value.replace(/\D/g, '').startsWith('1') && digitsBefore > 0) digitsBefore--
        const phone = formatPhone(input.value)
        phoneCaret.current = caretAfterDigits(phone, digitsBefore)
        setForm({ ...form, phone })
    }
    useLayoutEffect(() => {
        const input = phoneInput.current
        if (phoneCaret.current === null || !input || document.activeElement !== input) return
        input.setSelectionRange(phoneCaret.current, phoneCaret.current)
        phoneCaret.current = null
    }, [form.phone])

    const delivery = form.fulfillment === "delivery"

    // Phone is required for delivery and optional for pickup, but must be valid if given.
    function phoneProblem() {
        const phone = form.phone.trim()
        if (!phone) return delivery ? 'Phone is required for delivery' : null
        return isValidPhone(phone) ? null : PHONE_ERROR
    }

    function handleSubmit(e) {
        e.preventDefault()
        const problem = phoneProblem()
        if (problem) {
            setPhoneTouched(true)
            setErrors([problem])
            return
        }
        setSubmitting(true)
        setErrors([])
        fetch('/orders', {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                ...form,
                ...(delivery ? { pickup_date: "" } : addressFrom()),
                expected_subtotal: subtotal,
            }),
        })
        .then(r => r.json().then(data => ({ ok: r.ok, status: r.status, data })))
        .then(({ ok, status, data }) => {
            if (status === 401) {
                // Logged out since the page loaded, e.g. in another tab. What they typed stays.
                requireLogin('Log in to continue to payment.', () => setReload(n => n + 1))
                setSubmitting(false)
            } else if (ok && data.checkout_url) {
                // Off to Stripe to pay. The cart is emptied once payment succeeds.
                sessionStorage.setItem('checkoutForm', JSON.stringify(form))
                window.location.assign(data.checkout_url)
            } else {
                // Some errors come as one string rather than a list.
                setErrors([].concat(data.errors || "Something went wrong placing your order."))
                if (data.price_changed) setReload(n => n + 1)
                setSubmitting(false)
            }
        })
        .catch(() => {
            setErrors(["Something went wrong placing your order."])
            setSubmitting(false)
        })
    }

    if (items === null) {
        return <div className='cart checkout'><h2 id='food-title'>Checkout</h2><p>{loadError || "Loading..."}</p></div>
    }

    if (items.length === 0) {
        return (
            <div className='cart checkout'>
                <h2 id='food-title'>Checkout</h2>
                <p>Your cart is empty. <Link to='/made-it'>Find something sweet!</Link></p>
            </div>
        )
    }

    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const fee = deliveryFee(form.fulfillment, subtotal)
    const total = subtotal + fee
    const phoneError = phoneTouched ? phoneProblem() : null

    return (
        <div className='cart checkout'>
            <h2 id='food-title'>Checkout</h2>
            {paymentCancelled && (
                <p className='checkout-notice'>Payment cancelled. You weren't charged, and your cart is just as you left it.</p>
            )}
            <div className='checkout-layout'>
                <form className='checkout-form' onSubmit={handleSubmit}>
                    <fieldset className='checkout-fulfillment'>
                        <legend>How would you like to get your order?</legend>
                        <label className={`checkout-fulfillment-option ${!delivery ? 'checked' : ''}`}>
                            <input type='radio' name='fulfillment' value='pickup' checked={!delivery} onChange={handleChange} />
                            <span>
                                <strong>Pickup</strong><br />
                                <span className='checkout-optional'>Pick it up from Rachel</span>
                            </span>
                        </label>
                        <label className={`checkout-fulfillment-option ${delivery ? 'checked' : ''}`}>
                            <input type='radio' name='fulfillment' value='delivery' checked={delivery} onChange={handleChange} />
                            <span>
                                <strong>Delivery</strong><br />
                                <span className='checkout-optional'>Bring it to my door</span>
                            </span>
                        </label>
                    </fieldset>

                    <h3>{delivery ? 'Delivery details' : 'Pickup details'}</h3>
                    <label>
                        Name
                        <input name='name' value={form.name} onChange={handleChange} required />
                    </label>
                    <label>
                        Email
                        <input type='email' name='email' value={form.email} onChange={handleChange} required />
                    </label>
                    <label>
                        <span>Phone {!delivery && <span className='checkout-optional'>(optional)</span>}</span>
                        <input type='tel' name='phone' ref={phoneInput} value={form.phone} onChange={handlePhoneChange}
                            autoComplete='tel-national'
                            onBlur={() => setPhoneTouched(true)} required={delivery}
                            placeholder='(555) 123-4567' aria-invalid={!!phoneError}
                            className={phoneError ? 'input-invalid' : ''} />
                        {phoneError && <span className='checkout-field-error'>{phoneError}</span>}
                    </label>
                    {delivery && (
                        <fieldset className='checkout-address-fields'>
                            <legend>Delivery address</legend>
                            <AddressFields address={form} onChange={(part, value) => setForm({ ...form, [part]: value })} />
                        </fieldset>
                    )}
                    {delivery ? (
                        <div className='checkout-estimate'>
                            <span className='checkout-estimate-label'>Estimated delivery</span>
                            <span>{DELIVERY_ESTIMATE} <span className='checkout-optional'>(around {deliveryEstimate()})</span></span>
                        </div>
                    ) : (
                        <label>
                            Pickup date
                            <input type='date' name='pickup_date' min={today()} value={form.pickup_date} onChange={handleChange} required />
                        </label>
                    )}
                    <label>
                        Notes <span className='checkout-optional'>(optional)</span>
                        <textarea name='notes' rows='3' value={form.notes} onChange={handleChange}
                            placeholder='Allergies, a message for the cake, etc.' />
                    </label>
                    {errors.length > 0 && (
                        <ul className='checkout-errors'>
                            {errors.map(err => <li key={err}>{err}</li>)}
                        </ul>
                    )}
                    <button type='submit' className='cart-checkout' disabled={submitting}>
                        {submitting ? 'Taking you to payment...' : `Continue to payment · $${total}`}
                    </button>
                    <p className='checkout-optional'>You'll pay by card on Stripe's secure checkout page.</p>
                </form>

                <div className='checkout-summary'>
                    <h3>Order summary</h3>
                    <ul className='checkout-summary-list'>
                        {items.map(item => (
                            <li key={item.id}>
                                <span>{item.quantity} × {item.name}</span>
                                <span>${item.price * item.quantity}</span>
                            </li>
                        ))}
                    </ul>
                    <OrderTotals fulfillment={form.fulfillment} subtotal={subtotal} fee={fee} showFreeHint />
                    <Link to='/cart'>Edit cart</Link>
                </div>
            </div>
        </div>
    )
}

export default Checkout
