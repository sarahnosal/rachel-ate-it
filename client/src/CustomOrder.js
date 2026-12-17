import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { errorsFrom } from './messageHelpers'
import { CATEGORIES } from './categories'

const MAX_PRICE = 999999 // mirrors BakedGood::MAX_PRICE
const MAX_QUANTITY = 1000 // mirrors BakedGood::MAX_CUSTOM_QUANTITY

// Rachel's form for accepting a custom order: it goes into the customer's cart and
// is offered in the conversation. `onCreated(message)` gets the new message.
export function CustomOrderForm({ conversation, bakedGoods, onCreated, onCancel }) {
    const [form, setForm] = useState({
        name: conversation.baked_good ? `Custom ${conversation.baked_good.name}` : '',
        description: '',
        price: '',
        quantity: '1',
        base_baked_good_id: conversation.baked_good ? String(conversation.baked_good.id) : '',
        category: '',
    })
    const [errors, setErrors] = useState([])
    const [saving, setSaving] = useState(false)

    const change = e => setForm({ ...form, [e.target.name]: e.target.value })
    const price = parseInt(form.price, 10) || 0
    const quantity = parseInt(form.quantity, 10) || 0
    const base = bakedGoods.find(g => String(g.id) === form.base_baked_good_id)
    // The category starts as the conversation's item's, once the menu has loaded.
    const startCategory = bakedGoods.find(g => g.id === conversation.baked_good?.id)?.category || ''
    const category = form.category || startCategory

    function handleSubmit(e) {
        e.preventDefault()
        setSaving(true)
        setErrors([])
        fetch(`/conversations/${conversation.id}/custom_items`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...form, category, name: form.name.trim(), description: form.description.trim() }),
        })
            .then(r => r.json().catch(() => ({})).then(data => ({ ok: r.ok, data })))
            .then(({ ok, data }) => {
                if (!ok) throw errorsFrom(data, "Couldn't create it. Please try again.")
                onCreated(data)
            })
            .catch(err => {
                setErrors(Array.isArray(err) ? err : ["Couldn't create it. Please try again."])
                setSaving(false)
            })
    }

    return (
        <form className='checkout-form custom-order-form' onSubmit={handleSubmit}>
            <h3>Create a custom order for {conversation.customer_name}</h3>
            <p className='checkout-optional'>
                It goes straight into their cart. They'll choose pickup or delivery, add their details and pay at checkout.
            </p>
            <label>
                Name
                <input name='name' value={form.name} onChange={change} maxLength={100} required
                    placeholder='3-tier vanilla wedding cake' />
            </label>
            <label>
                Description
                <textarea name='description' rows='3' value={form.description} onChange={change} required
                    placeholder='What you agreed on: size, flavors, decorations, servings...' />
            </label>
            <div className='custom-order-numbers'>
                <label>
                    Price each
                    <span className='add-baked-good-price'>
                        $<input type='number' name='price' min='1' max={MAX_PRICE} step='1' inputMode='numeric'
                            value={form.price} onChange={change} required />
                    </span>
                </label>
                <label>
                    Quantity
                    <input type='number' name='quantity' min='1' max={MAX_QUANTITY} step='1' inputMode='numeric'
                        value={form.quantity} onChange={change} required />
                </label>
                <span className='custom-order-total'>Total: ${price * quantity}</span>
            </div>
            <label>
                Category
                <select name='category' value={category} onChange={change} required>
                    <option value='' disabled>Choose a category</option>
                    {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
            </label>
            <label>
                <span>Photo <span className='checkout-optional'>(optional: use a menu item's picture)</span></span>
                <span className='custom-order-photo'>
                    <img src={base ? base.image : '/image/custom-order.svg'} alt='' />
                    <select name='base_baked_good_id' value={form.base_baked_good_id} onChange={change}>
                        <option value=''>No photo (a "Custom order" picture)</option>
                        {bakedGoods.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                </span>
            </label>
            <p className='custom-order-showcase-note'>
                Once the order is picked up or shipped, this name, description, category and photo are shown on
                Rachel Made It as a custom creation, without the price. You can edit that listing afterwards,
                for example to add a photo of the finished piece.
            </p>
            {errors.length > 0 && (
                <ul className='checkout-errors' role='alert'>
                    {errors.map(err => <li key={err}>{err}</li>)}
                </ul>
            )}
            <button type='submit' className='cart-checkout' disabled={saving}>
                {saving ? 'Adding...' : `Add to ${conversation.customer_name}'s cart`}
            </button>
            <button type='button' className='order-action-link' onClick={onCancel} disabled={saving}>Never mind</button>
        </form>
    )
}

// The custom order card inside a message, for the customer and for Rachel.
export function CustomItemCard({ item, user, customerName, onChanged, onCartChange }) {
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const total = item.price * item.quantity

    function send(url, options) {
        setBusy(true)
        setError('')
        return fetch(url, options)
            .then(r => r.ok ? null : r.json().catch(() => ({})).then(data => { throw errorsFrom(data, 'Something went wrong.') }))
            .then(() => onChanged())
            .catch(err => setError([].concat(err).join(' ')))
            .finally(() => setBusy(false))
    }

    function addToCart() {
        send('/cart_items', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ baked_good_id: item.id }),
        }).then(onCartChange)
    }

    function withdraw() {
        if (!window.confirm(`Withdraw "${item.name}"? It will be taken out of ${customerName}'s cart.`)) return
        send(`/baked_goods/${item.id}/withdraw`, { method: 'PATCH' })
    }

    const status = {
        in_cart: user.admin ? `In ${customerName}'s cart, waiting for checkout` : 'In your cart',
        not_in_cart: user.admin ? `${customerName} took it out of their cart` : 'Not in your cart',
        ordered: `Ordered${item.order_id ? ` · Order #${item.order_id}` : ''}`,
        withdrawn: user.admin ? 'You withdrew this' : 'Rachel withdrew this offer',
    }[item.status]

    return (
        <div className={`custom-item-card custom-item-${item.status}`}>
            <img src={item.image} alt='' />
            <div className='custom-item-info'>
                <span className='custom-badge'>Custom order</span>
                <span className='custom-item-name'>{item.name}</span>
                <span className='custom-item-description'>{item.description}</span>
                <span className='custom-item-price'>
                    {item.quantity > 1 ? `${item.quantity} × $${item.price} = $${total}` : `$${total}`}
                </span>
                <span className='custom-item-status'>{status}</span>
                <span className='custom-item-actions'>
                    {!user.admin && item.status === 'in_cart' && (
                        <Link to='/cart' className='cart-checkout custom-item-button'>Go to cart</Link>
                    )}
                    {!user.admin && item.status === 'not_in_cart' && (
                        <button type='button' className='cart-checkout custom-item-button' onClick={addToCart} disabled={busy}>
                            {busy ? 'Adding...' : 'Add to cart'}
                        </button>
                    )}
                    {item.status === 'ordered' && (
                        <Link to='/account' className='order-action-link'>{user.admin ? 'See orders' : 'See your order'}</Link>
                    )}
                    {user.admin && (item.status === 'in_cart' || item.status === 'not_in_cart') && (
                        <button type='button' className='order-action-link' onClick={withdraw} disabled={busy}>
                            Withdraw
                        </button>
                    )}
                </span>
                {error && <span className='checkout-errors' role='alert'>{error}</span>}
            </div>
        </div>
    )
}
