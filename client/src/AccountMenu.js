import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

// The name in the header on wider screens: opens "My account" and "Log out".
// Phones have both in the hamburger menu instead (see mobile.css).
function AccountMenu({ name, newOrders, orderUpdated, news, onLogOut }) {
    const [open, setOpen] = useState(false)
    const menuRef = useRef(null)
    const buttonRef = useRef(null)
    const { pathname } = useLocation()

    useEffect(() => setOpen(false), [pathname])

    useEffect(() => {
        if (!open) return
        function onKey(e) {
            if (e.key !== 'Escape') return
            setOpen(false)
            buttonRef.current.focus()
        }
        // A click or a Tab to anywhere else closes it.
        function onOutside(e) {
            if (!menuRef.current.contains(e.target)) setOpen(false)
        }
        document.addEventListener('keydown', onKey)
        document.addEventListener('mousedown', onOutside)
        document.addEventListener('focusin', onOutside)
        return () => {
            document.removeEventListener('keydown', onKey)
            document.removeEventListener('mousedown', onOutside)
            document.removeEventListener('focusin', onOutside)
        }
    }, [open])

    return (
        <div className='account-menu' ref={menuRef}>
            <button type='button' className='account-menu-toggle' ref={buttonRef}
                onClick={() => setOpen(wasOpen => !wasOpen)}
                aria-expanded={open} aria-controls='account-menu-list'
                aria-label={`${name}, account menu${news ? ` (${news})` : ''}`}>
                <span className='account-avatar' aria-hidden='true'>
                    {name?.charAt(0).toUpperCase()}
                    {newOrders > 0 && <span className='messages-icon-count'>{newOrders > 99 ? '99+' : newOrders}</span>}
                    {orderUpdated && <span className='account-dot' />}
                </span>
                <span className='account-menu-name'>{name}</span>
                <svg viewBox='0 0 24 24' width='20' height='20' fill='currentColor' aria-hidden='true'>
                    <path d={open ? 'M7 14l5-5 5 5z' : 'M7 10l5 5 5-5z'} />
                </svg>
            </button>
            {open && (
                <div id='account-menu-list' className='account-menu-list' onClick={() => setOpen(false)}>
                    <Link to='/account'>My account</Link>
                    <Link to='/home' onClick={onLogOut}>Log out</Link>
                </div>
            )}
        </div>
    )
}

export default AccountMenu
