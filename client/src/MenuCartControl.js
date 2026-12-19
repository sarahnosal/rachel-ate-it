import React from 'react'
import Button from '@mui/material/Button';
import { BUTTON_STYLES } from './buttonStyles';

// Add to Cart, or the stepper once it's in the cart, for one item in the menu list.
function MenuCartControl({ bakedGood, cart }) {
    const { id, name } = bakedGood
    const line = cart.line(id)
    const busy = cart.busy(id)

    return (
        <span className='menu-cart'>
            {line ? (
                <span className='cart-stepper' role='group' aria-label={`${name} in your cart`}>
                    <button type='button' onClick={() => cart.change(id, line.quantity - 1)} disabled={busy}
                        aria-label={line.quantity === 1 ? `Remove ${name} from cart` : `Remove one ${name}`}>−</button>
                    <span className='cart-stepper-count' aria-live='polite'>{line.quantity}</span>
                    <button type='button' onClick={() => cart.change(id, line.quantity + 1)} disabled={busy}
                        aria-label={`Add one more ${name}`}>+</button>
                </span>
            ) : (
                <Button variant='contained' sx={BUTTON_STYLES} onClick={() => cart.add(id)}
                    disabled={busy || cart.loading} aria-label={`Add ${name} to cart`}>Add to Cart</Button>
            )}
            {cart.error(id) && <span className='cart-message' role='alert'>{cart.error(id)}</span>}
        </span>
    )
}

export default MenuCartControl
