import React, { useEffect, useState } from 'react'
import { Link, useHistory, useLocation } from 'react-router-dom'
import { MAX_BODY, MAX_SUBJECT, errorsFrom } from './messageHelpers'

// /messages/new: a customer starts a conversation with Rachel. ?baked_good_id= or
// ?order_id= (from the "Ask Rachel" buttons) says what it's about.
function NewMessage({ bakedGoods, onSent }) {
    const history = useHistory()
    const params = new URLSearchParams(useLocation().search)
    const orderId = params.get('order_id')
    const bakedGood = bakedGoods.find(g => String(g.id) === params.get('baked_good_id'))

    const [subject, setSubject] = useState(() =>
        bakedGood ? `About the ${bakedGood.name}` : orderId ? `About order #${orderId}` : '')
    // Opened straight from a link, the menu may still be loading: fill in the subject once it's here.
    useEffect(() => {
        if (bakedGood) setSubject(s => s || `About the ${bakedGood.name}`)
    }, [bakedGood])
    const [body, setBody] = useState('')
    const [errors, setErrors] = useState([])
    const [sending, setSending] = useState(false)

    function handleSubmit(e) {
        e.preventDefault()
        setSending(true)
        setErrors([])
        fetch('/conversations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subject, body, baked_good_id: bakedGood?.id, order_id: orderId }),
        })
            .then(r => r.json().catch(() => ({})).then(data => ({ ok: r.ok, data })))
            .then(({ ok, data }) => {
                if (!ok) throw errorsFrom(data, "Couldn't send. Please try again.")
                onSent()
                history.replace(`/messages/${data.id}`)
            })
            .catch(err => {
                setErrors(Array.isArray(err) ? err : ["Couldn't send. Please try again."])
                setSending(false)
            })
    }

    return (
        <div className='cart checkout new-message'>
            <h2 id='food-title'>Message Rachel</h2>
            <form className='checkout-form' onSubmit={handleSubmit}>
                {(bakedGood || orderId) && (
                    <div className='new-message-about'>
                        {bakedGood && <img src={bakedGood.image} alt='' />}
                        <span>About: <strong>{bakedGood ? bakedGood.name : `Order #${orderId}`}</strong></span>
                    </div>
                )}
                <label>
                    Subject
                    <input value={subject} onChange={e => setSubject(e.target.value)} maxLength={MAX_SUBJECT} required
                        placeholder='Custom birthday cake, a big cookie order...' />
                </label>
                <label>
                    Message
                    <textarea rows='8' value={body} onChange={e => setBody(e.target.value)} maxLength={MAX_BODY} required
                        placeholder="What are you looking for? Include dates, quantities, flavors or anything else Rachel should know." />
                </label>
                {errors.length > 0 && (
                    <ul className='checkout-errors' role='alert'>
                        {errors.map(err => <li key={err}>{err}</li>)}
                    </ul>
                )}
                <button type='submit' className='cart-checkout' disabled={sending || !subject.trim() || !body.trim()}>
                    {sending ? 'Sending...' : 'Send message'}
                </button>
                <Link to='/messages'>Cancel</Link>
            </form>
        </div>
    )
}

export default NewMessage
