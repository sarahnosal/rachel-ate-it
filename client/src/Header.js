import React from 'react'
import { Link } from 'react-router-dom'
import Button from '@mui/material/Button';
import { useRequireLogin } from './LoginPrompt'


function Header({setUser, user, cartCount}) {
    const requireLogin = useRequireLogin()

    function handleClick() {
        fetch('/logout', {
            method: 'DELETE'
        })
        .then((r) => {
            if (r.ok) {
                setUser(null)
            }
        })
    }

    return (
        <div className='header'>
            <h1 id='title'>Rachel Ate It!</h1>
            <p id='phrase'>...so you know it's good!</p>
            <span id='welcome' className={user ? undefined : 'guest'}>
                {user && `Welcome, ${user.name}!`}
                {!user?.admin && (
                <Link to='/cart' className='cart-icon-link'
                    aria-label={`View your cart (${cartCount} ${cartCount === 1 ? 'item' : 'items'})`}
                    title='Your cart'>
                    {/* Shopping cart icon (Material Design "shopping_cart" path) */}
                    <svg viewBox='0 0 24 24' width='36' height='36' fill='currentColor' aria-hidden='true'>
                        <path d='M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1.003 1.003 0 0 0 20 4H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z'/>
                        {/* Item count in white, centered in the cart's basket */}
                        {cartCount > 0 && (
                            <text x='12.6' y='8.6' className='cart-icon-count'
                                fontSize={cartCount > 99 ? 4.2 : cartCount > 9 ? 5.4 : 7}>
                                {cartCount > 99 ? '99+' : cartCount}
                            </text>
                        )}
                    </svg>
                </Link>
                )}
            </span>
            {user ? (
                <Link id='nav-links-button' to='/home'>
                    <Button
                        onClick={handleClick}
                        variant='container'
                        color='sucess'
                        sx={{fontFamily: 'Cormorant SC', fontWeight: 'bold'}}>Log Out</Button>
                </Link>
            ) : (
                <div id='nav-links-button'>
                    <Button
                        onClick={() => requireLogin('Log in, or sign up for an account.')}
                        variant='container'
                        sx={{fontFamily: 'Cormorant SC', fontWeight: 'bold'}}>Log In</Button>
                </div>
            )}
            <nav className='NavBarItems'>
                <ul className='nav-menu'>
                    <Link id='home' to='/home' className='nav-links'>Home</Link>
                    <Link id='rachel-made-it' to='/made-it' className='nav-links'>Rachel Made It</Link>
                    <Link id='rachel-ate-it' to='/ate-it' className='nav-links'>Rachel Ate It</Link>
                    <Link id='about' to='/about' className='nav-links'>About</Link>
                    <Link id='account' to='/account' className='nav-links'>Account</Link>
                    
                </ul>

            </nav>
        </div>
    )
}

export default Header
