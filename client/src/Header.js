import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Button from '@mui/material/Button';
import { useRequireLogin } from './LoginPrompt'
import SearchBox from './SearchBox'
import AccountMenu from './AccountMenu'


function Header({setUser, user, cartCount, unreadMessages, newOrders = 0, orderUpdated = false}) {
    const requireLogin = useRequireLogin()

    // The hamburger menu, on screens 900px and narrower (see mobile.css). Wider screens always show it.
    const [menuOpen, setMenuOpen] = useState(false)
    const toggleRef = useRef(null)
    const { pathname } = useLocation()

    const closeMenu = useCallback(() => {
        setMenuOpen(false)
        // The focused item is about to be hidden. This is also where the login popup returns focus.
        toggleRef.current.focus()
    }, [])

    useEffect(() => setMenuOpen(false), [pathname])

    useEffect(() => {
        if (!menuOpen) return
        function onKey(e) {
            if (e.key === 'Escape') closeMenu()
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
    }, [menuOpen, closeMenu])

    function handleMenuClick(e) {
        if (!menuOpen || !e.target.closest('a, button')) return
        closeMenu()
        // Otherwise the next page opens as far down as this one was scrolled.
        if (e.target.closest('a')) window.scrollTo(0, 0)
    }

    const ordersText = `${newOrders} new ${newOrders === 1 ? 'order' : 'orders'}`
    const accountNews = newOrders > 0 ? ordersText : orderUpdated ? 'order status updated' : ''
    // What the closed hamburger menu is holding.
    const waiting = [unreadMessages > 0 && `${unreadMessages} unread messages`, accountNews].filter(Boolean)

    function handleClick() {
        // Clear the user straight away, so the page change this click causes
        // doesn't start logged-in requests (like the unread-message check).
        setUser(null)
        fetch('/logout', {
            method: 'DELETE'
        })
    }

    return (
        <div className='header'>
            <button type='button' className='menu-toggle' ref={toggleRef} onClick={() => setMenuOpen(open => !open)}
                aria-expanded={menuOpen} aria-controls='site-menu'
                aria-label={waiting.length > 0 ? `Menu (${waiting.join(', ')})` : 'Menu'}>
                <svg viewBox='0 0 24 24' width='30' height='30' fill='none' stroke='currentColor' strokeWidth='2.5' strokeLinecap='round' aria-hidden='true'>
                    <path d={menuOpen ? 'M6 6l12 12M18 6L6 18' : 'M3 6h18M3 12h18M3 18h18'} />
                </svg>
                {waiting.length > 0 && !menuOpen && <span className='menu-toggle-dot' aria-hidden='true' />}
            </button>
            <h1 id='title'>Rachel Ate It!</h1>
            <p id='phrase'>...so you know it's good!</p>
            <span id='welcome' className={user ? 'signed-in' : undefined} onClick={() => setMenuOpen(false)}>
                <Link to='/messages' className={`cart-icon-link messages-icon-link${user?.admin ? '' : ' beside-cart'}`}
                    aria-label={unreadMessages > 0 ? `Messages (${unreadMessages} unread)` : 'Messages'}
                    title={user?.admin ? 'Customer messages' : 'Message Rachel'}>
                    {/* Envelope icon (Material Design "mail" path) */}
                    <svg viewBox='0 0 24 24' width='34' height='34' fill='currentColor' aria-hidden='true'>
                        <path d='M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z'/>
                    </svg>
                    {unreadMessages > 0 && (
                        <span className='messages-icon-count'>{unreadMessages > 99 ? '99+' : unreadMessages}</span>
                    )}
                </Link>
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
                {user && (
                    <AccountMenu name={user.name} newOrders={newOrders} orderUpdated={orderUpdated}
                        news={accountNews} onLogOut={handleClick} />
                )}
            </span>
            {menuOpen && <div className='menu-backdrop' onClick={closeMenu} />}
            <div id='site-menu' className={`header-menu${menuOpen ? ' open' : ''}`} onClick={handleMenuClick}>
                {user && <p className='menu-welcome'>Welcome, {user.name}!</p>}
                <nav className='NavBarItems'>
                    <ul className='nav-menu'>
                        <Link id='home' to='/home' className='nav-links'>Home</Link>
                        <Link id='rachel-made-it' to='/made-it' className='nav-links'>Rachel Made It</Link>
                        <Link id='rachel-ate-it' to='/ate-it' className='nav-links'>Rachel Ate It</Link>
                        <Link id='about' to='/about' className='nav-links'>About</Link>
                        {/* Phones only; wider screens have it in the name menu in the header. */}
                        <Link id='account' to='/account' className='nav-links account-link menu-only-link'
                            aria-label={accountNews ? `Account (${accountNews})` : undefined}>
                            Account
                            {newOrders > 0 && (
                                <span className='messages-icon-count' aria-hidden='true'>{newOrders > 99 ? '99+' : newOrders}</span>
                            )}
                            {orderUpdated && <span className='account-dot' aria-hidden='true' />}
                        </Link>
                        {/* Phones only: the header bar has room for one icon (see mobile.css). */}
                        <Link to='/messages' className='nav-links menu-only-link'>
                            Messages{unreadMessages > 0 && ` (${unreadMessages} new)`}
                        </Link>
                    </ul>
                    <SearchBox />
                </nav>
                {user ? (
                    <Link id='nav-links-button' className='menu-logout' to='/home'>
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
            </div>
        </div>
    )
}

export default Header
