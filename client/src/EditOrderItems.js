import React, { useState, useEffect } from 'react'
import Select from '@mui/material/Select'
import MenuItem from '@mui/material/MenuItem'
import OrderTotals from './OrderTotals'
import { deliveryFee, whenText, money } from './orderRules'

// The "Add an item" dropdown, in the site's pink and green.
// (A native <select>'s open list can't be styled, so this uses MUI's.)
const GREEN = '#1D6947'
const PINK = '#DD798C'
const SELECT_SX = {
    flex: 1,
    minWidth: 160,
    background: 'white',
    color: GREEN,
    fontFamily: "'Cormorant SC', serif",
    fontSize: 17,
    fontWeight: 'bold',
    borderRadius: '4px',
    '& .MuiSelect-select': { padding: '6px 32px 6px 10px' },
    '& .MuiOutlinedInput-notchedOutline': { borderColor: PINK },
    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: PINK },
    '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: GREEN, borderWidth: 2 },
    '& .MuiSelect-icon': { color: GREEN },
}
const MENU_PROPS = {
    PaperProps: {
        sx: {
            marginTop: '4px',
            background: '#F3DFE3',
            border: `2px solid ${PINK}`,
            borderRadius: '4px',
            boxShadow: '0 6px 16px rgba(0, 0, 0, 0.25)',
            '& .MuiMenuItem-root': {
                color: GREEN,
                fontFamily: "'Cormorant SC', serif",
                fontSize: 18,
                fontWeight: 'bold',
                display: 'flex',
                justifyContent: 'space-between',
                gap: '24px',
            },
            '& .MuiMenuItem-root:hover, & .MuiMenuItem-root.Mui-focusVisible': { background: '#F0BEC8' },
            '& .MuiMenuItem-root.Mui-selected, & .MuiMenuItem-root.Mui-selected:hover': { background: PINK },
        },
    },
}

// Popup body for changing an order's contents. Works on a draft copy and only
// sends it when the customer saves. Items already on the order keep the price
// they were ordered at; newly added ones use today's price (the server does
// the same when it recalculates the total).
function EditOrderItems({ order, busy, error, pricesVersion, onSave, onClose }) {
    const [lines, setLines] = useState(() =>
        order.order_items.map(i => ({ baked_good_id: i.baked_good_id, name: i.name, price: i.price, quantity: i.quantity, custom: i.custom }))
    )
    const [menu, setMenu] = useState(null)
    const [menuError, setMenuError] = useState("")
    const [toAdd, setToAdd] = useState("")

    useEffect(() => {
        fetch('/baked_goods')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(menu => {
            setMenu(menu)
            const ordered = new Set(order.order_items.map(i => i.baked_good_id))
            setLines(lines => lines.map(line => {
                const today = !ordered.has(line.baked_good_id) && menu.find(b => b.id === line.baked_good_id)
                return today ? { ...line, name: today.name, price: today.price } : line
            }))
        })
        .catch(() => setMenuError("Couldn't load the menu, so you can't add new items right now."))
    }, [order.order_items, pricesVersion])

    function setQuantity(id, quantity) {
        setLines(lines => lines
            .map(l => l.baked_good_id === id ? { ...l, quantity } : l)
            .filter(l => l.quantity > 0))
    }

    function addItem() {
        const bg = menu.find(b => b.id === Number(toAdd))
        if (!bg) return
        setLines(lines => [...lines, { baked_good_id: bg.id, name: bg.name, price: bg.price, quantity: 1 }])
        setToAdd("")
    }

    const inOrder = new Set(lines.map(l => l.baked_good_id))
    // Showcases of custom orders can't be bought.
    const addable = (menu || []).filter(b => !inOrder.has(b.id) && !b.showcase)
    const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0)
    const fee = deliveryFee(order.fulfillment, subtotal)

    const original = order.order_items.map(i => `${i.baked_good_id}:${i.quantity}`).sort().join()
    const current = lines.map(l => `${l.baked_good_id}:${l.quantity}`).sort().join()
    const unchanged = original === current

    // For card-paid orders: positive = customer pays more, negative = refund.
    const balance = order.paid_by_card && lines.length > 0 ? subtotal + fee - order.paid : 0

    function handleSubmit(e) {
        e.preventDefault()
        onSave(lines.map(({ baked_good_id, quantity }) => ({ baked_good_id, quantity })), subtotal)
    }

    return (
        <form onSubmit={handleSubmit} className='reschedule-modal edit-items-modal' role='dialog' aria-labelledby={`edit-items-title-${order.id}`}>
            <h3 id={`edit-items-title-${order.id}`}>Edit your order</h3>
            <p className='reschedule-current'>Order #{order.id} · {whenText(order)}</p>

            <div className='cancel-modal-summary'>
                {lines.length === 0 ? (
                    <p className='edit-items-empty'>
                        Your order needs at least one item. To remove everything, cancel the order instead.
                    </p>
                ) : (
                    <ul className='edit-items-list'>
                        {lines.map(line => (
                            <li key={line.baked_good_id}>
                                <span className='edit-items-name'>
                                    {line.name}<br />
                                    <span className='edit-items-price'>${line.price} each</span>
                                </span>
                                {line.custom ? (
                                    // A custom order's quantity is Rachel's to set; it can only be removed.
                                    <span className='cart-quantity cart-quantity-fixed' title='Set by Rachel'>
                                        <span>{line.quantity}</span>
                                    </span>
                                ) : (
                                    <span className='cart-quantity'>
                                        <button type='button' onClick={() => setQuantity(line.baked_good_id, line.quantity - 1)}
                                            aria-label={`Remove one ${line.name}`}>−</button>
                                        <span>{line.quantity}</span>
                                        <button type='button' onClick={() => setQuantity(line.baked_good_id, line.quantity + 1)}
                                            aria-label={`Add one ${line.name}`}>+</button>
                                    </span>
                                )}
                                <span className='edit-items-line-total'>${line.price * line.quantity}</span>
                                <button type='button' className='cart-remove' onClick={() => setQuantity(line.baked_good_id, 0)}>Remove</button>
                            </li>
                        ))}
                    </ul>
                )}

                <div className='edit-items-add'>
                    {menuError ? (
                        <span className='checkout-optional'>{menuError}</span>
                    ) : menu === null ? (
                        <span className='checkout-optional'>Loading menu...</span>
                    ) : addable.length === 0 ? (
                        <span className='checkout-optional'>Everything on the menu is already in your order.</span>
                    ) : (
                        <>
                            <span id={`add-item-${order.id}`}>Add an item</span>
                            <Select
                                labelId={`add-item-${order.id}`}
                                value={toAdd}
                                onChange={e => setToAdd(e.target.value)}
                                displayEmpty
                                renderValue={id => {
                                    const bg = addable.find(b => b.id === Number(id))
                                    return bg ? bg.name : <span className='edit-items-placeholder'>Choose a baked good…</span>
                                }}
                                sx={SELECT_SX}
                                MenuProps={MENU_PROPS}
                            >
                                {addable.map(b => (
                                    <MenuItem key={b.id} value={String(b.id)}>
                                        <span>{b.name}</span>
                                        <span>${b.price}</span>
                                    </MenuItem>
                                ))}
                            </Select>
                            <button type='button' className='order-action-button' disabled={!toAdd} onClick={addItem}>Add</button>
                        </>
                    )}
                </div>

                <OrderTotals fulfillment={order.fulfillment} subtotal={subtotal} fee={fee}
                    showFreeHint={lines.length > 0} previousTotal={order.total} className='order-total' />
            </div>

            {!unchanged && balance > 0 && (
                <p className='edit-items-balance'>You'll pay the {money(balance)} difference by card. Your changes are saved once it's paid.</p>
            )}
            {!unchanged && balance < 0 && (
                <p className='edit-items-balance'>We'll refund {money(-balance)} to your card.</p>
            )}
            {error && <p className='checkout-errors'>{error}</p>}
            <button type='submit' className='cart-checkout' disabled={busy || unchanged || lines.length === 0}>
                {busy ? 'Saving...' : balance > 0 && !unchanged ? `Continue to pay ${money(balance)}` : 'Save changes'}
            </button>
            <button type='button' className='order-action-link' disabled={busy} onClick={onClose}>Never mind</button>
        </form>
    )
}

export default EditOrderItems
