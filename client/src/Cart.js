import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'

function Cart({ onCartChange }) {
    const [items, setItems] = useState(null)
    const [error, setError] = useState("")

    useEffect(() => {
        fetch('/cart_items')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(setItems)
        .catch(() => setError("Couldn't load your cart."))
    }, [])

    function changeQuantity(item, quantity) {
        if (quantity < 1) return removeItem(item)
        fetch(`/cart_items/${item.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ quantity }),
        })
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(updated => {
            setItems(items => items.map(i => i.id === updated.id ? updated : i))
            onCartChange()
        })
        .catch(() => setError("Couldn't update your cart."))
    }

    function removeItem(item) {
        fetch(`/cart_items/${item.id}`, { method: "DELETE" })
        .then(r => {
            if (!r.ok) return Promise.reject()
            setItems(items => items.filter(i => i.id !== item.id))
            onCartChange()
        })
        .catch(() => setError("Couldn't update your cart."))
    }

    if (items === null) {
        return <div className='cart'><h2 id='food-title'>Your Cart</h2><p>{error || "Loading..."}</p></div>
    }

    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0)

    return (
        <div className='cart'>
            <h2 id='food-title'>Your Cart</h2>
            {error && <p style={{ color: 'red' }}>{error}</p>}
            {items.length === 0 ? (
                <p>Your cart is empty. <Link to='/made-it'>Find something sweet!</Link></p>
            ) : (
                <>
                    {items.map(item => (
                        <div key={item.id} className='cart-item'>
                            <Link to={itemPath(item)}><img src={item.image} alt={item.name} /></Link>
                            <div className='cart-item-info'>
                                <Link className='cart-item-name' to={itemPath(item)}>{item.name}</Link><br />
                                {item.custom && <span className='custom-badge'>Custom order from Rachel</span>}
                                <span>${item.price} each</span>
                            </div>
                            {item.custom ? (
                                // Rachel set the quantity; changing it means messaging her.
                                <div className='cart-quantity cart-quantity-fixed' title='Set by Rachel'>
                                    <span>{item.quantity}</span>
                                </div>
                            ) : (
                                <div className='cart-quantity'>
                                    <button onClick={() => changeQuantity(item, item.quantity - 1)} aria-label={`Remove one ${item.name}`}>−</button>
                                    <span>{item.quantity}</span>
                                    <button onClick={() => changeQuantity(item, item.quantity + 1)} aria-label={`Add one ${item.name}`}>+</button>
                                </div>
                            )}
                            <span className='cart-item-info' style={{ flex: 'none' }}>${item.price * item.quantity}</span>
                            <button className='cart-remove' onClick={() => removeItem(item)}>Remove</button>
                        </div>
                    ))}
                    <div className='cart-footer'>
                        <p className='cart-total'>Total: ${total}</p>
                        <Link className='cart-checkout' to='/checkout'>Checkout</Link>
                    </div>
                </>
            )}
        </div>
    )
}

// Custom items go back to the conversation they came from; menu items to their page.
export function itemPath(item) {
    return item.custom && item.conversation_id ? `/messages/${item.conversation_id}` : `/made-it/${item.baked_good_id}`
}

export default Cart
