import React from 'react'
import { useRequireLogin } from './LoginPrompt'

// Stands in for pages that are about your own account. It doesn't open the popup by itself.
function LoginRequired({ title, message, buttonText = 'Log In' }) {
    const requireLogin = useRequireLogin()

    return (
        <div className='cart checkout'>
            <h2 id='food-title'>{title}</h2>
            <p>{message}</p>
            <button className='cart-checkout' onClick={() => requireLogin(message)}>{buttonText}</button>
        </div>
    )
}

export default LoginRequired
