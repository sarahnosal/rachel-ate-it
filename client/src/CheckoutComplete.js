import React, { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import OrderConfirmation from './OrderConfirmation'

// Stripe sends customers here after paying (?session_id=...). We ask the server
// to check the payment with Stripe, retrying briefly in case it's still processing.
function CheckoutComplete({ onCartChange }) {
    const sessionId = new URLSearchParams(useLocation().search).get('session_id')
    const [state, setState] = useState({ status: 'checking' })

    useEffect(() => {
        if (!sessionId) {
            setState({ status: 'error', message: "We couldn't find that payment." })
            return
        }
        let cancelled = false
        let attempts = 0

        function check() {
            fetch(`/orders/confirm_payment?session_id=${encodeURIComponent(sessionId)}`)
            .then(r => r.json().then(data => ({ ok: r.ok, data })))
            .then(({ ok, data }) => {
                if (cancelled) return
                if (!ok) throw new Error((data.errors || [])[0] || "We couldn't check your payment.")
                if (data.refunded) {
                    sessionStorage.removeItem('checkoutForm')
                    setState({ status: 'error', message: "That payment was refunded to your card. Check Your Orders to see what's been placed." })
                    onCartChange()
                } else if (data.payment_status === 'succeeded') {
                    sessionStorage.removeItem('checkoutForm')
                    setState({ status: 'paid', order: data.order })
                    onCartChange()
                } else if (data.payment_status === 'pending' && attempts++ < 10) {
                    setTimeout(check, 1500)
                } else if (data.payment_status === 'pending') {
                    setState({ status: 'error', message: "Your payment is still processing. Check Your Orders in a few minutes." })
                } else {
                    setState({ status: 'error', message: "That payment didn't go through, so you weren't charged." })
                }
            })
            .catch(err => !cancelled && setState({ status: 'error', message: err.message }))
        }
        check()
        return () => { cancelled = true }
    }, [sessionId, onCartChange])

    if (state.status === 'paid') return <OrderConfirmation order={state.order} />

    return (
        <div className='cart checkout'>
            <h2 id='food-title'>{state.status === 'checking' ? 'Confirming your payment…' : 'Checkout'}</h2>
            {state.status === 'checking'
                ? <p>Just a moment while we confirm your payment.</p>
                : <p>{state.message} <Link to='/checkout'>Back to checkout</Link></p>}
        </div>
    )
}

export default CheckoutComplete
