import './index.css';
import './mobile.css'
import React, { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import HomePage from './HomePage';
import Header from './Header';
import { LoginPromptProvider } from './LoginPrompt'


function App() {
  const [user, setUser] = useState(null) // null for guests
  const [checkedLogin, setCheckedLogin] = useState(false)
  // auto login
  useEffect(() => {
    fetch('/me')
      .then((r) => (r.ok ? r.json() : null))
      .then(setUser)
      .catch(() => {}) // browse as a guest
      .finally(() => setCheckedLogin(true))
  }, [])

  // Total number of items (sum of quantities) in the logged-in user's cart,
  // shown on the header's cart icon.
  const [cartCount, setCartCount] = useState(0)

  const refreshCartCount = useCallback(() => {
    fetch('/cart_items')
      .then((r) => (r.ok ? r.json() : []))
      .then((items) => setCartCount(items.reduce((sum, item) => sum + item.quantity, 0)))
      .catch(() => {})
  }, [])

  // The admin has no cart.
  useEffect(() => {
    if (user && !user.admin) refreshCartCount()
    else setCartCount(0)
  }, [user, refreshCartCount])

  // Conversations with something new to read, shown on the header's envelope.
  // Checked on each page change and every minute, so Rachel's replies turn up.
  const [unreadMessages, setUnreadMessages] = useState(0)
  const { pathname } = useLocation()

  const refreshUnreadMessages = useCallback(() => {
    fetch('/conversations/unread_count')
      .then((r) => (r.ok ? r.json() : { count: 0 }))
      .then((data) => setUnreadMessages(data.count))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!user) { setUnreadMessages(0); return }
    refreshUnreadMessages()
    const timer = setInterval(() => { if (!document.hidden) refreshUnreadMessages() }, 60000)
    return () => clearInterval(timer)
  }, [user, pathname, refreshUnreadMessages])

  // Orders placed since Rachel last looked, shown on the header's Account link.
  const [newOrders, setNewOrders] = useState(0)

  const refreshNewOrders = useCallback(() => {
    fetch('/admin/orders/unseen_count')
      .then((r) => (r.ok ? r.json() : { count: 0 }))
      .then((data) => setNewOrders(data.count))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!user?.admin) { setNewOrders(0); return }
    refreshNewOrders()
    const timer = setInterval(() => { if (!document.hidden) refreshNewOrders() }, 60000)
    return () => clearInterval(timer)
  }, [user, pathname, refreshNewOrders])

  // Whether Rachel has changed an order's status since this customer last looked:
  // the dot on the header's Account link.
  const [orderUpdated, setOrderUpdated] = useState(false)

  const refreshOrderUpdates = useCallback(() => {
    fetch('/orders/unseen_count')
      .then((r) => (r.ok ? r.json() : { count: 0 }))
      .then((data) => setOrderUpdated(data.count > 0))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!user || user.admin) { setOrderUpdated(false); return }
    refreshOrderUpdates()
    const timer = setInterval(() => { if (!document.hidden) refreshOrderUpdates() }, 60000)
    return () => clearInterval(timer)
  }, [user, pathname, refreshOrderUpdates])

  // Otherwise logged-in users would briefly see the guest version of each page.
  if (!checkedLogin) return null

  return (
    <LoginPromptProvider setUser={setUser}>
      <Header setUser={setUser} user={user} cartCount={cartCount} unreadMessages={unreadMessages} newOrders={newOrders} orderUpdated={orderUpdated}/>
      <HomePage setUser={setUser} user={user} onCartChange={refreshCartCount} onMessagesRead={refreshUnreadMessages}
        newOrders={newOrders} onOrdersSeen={refreshNewOrders}
        orderUpdated={orderUpdated} onOrderUpdatesSeen={refreshOrderUpdates}/>
    </LoginPromptProvider>
  );
}

export default App;