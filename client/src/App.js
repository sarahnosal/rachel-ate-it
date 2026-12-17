import './index.css';
import './mobile.css'
import React, { useCallback, useEffect, useState } from 'react'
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

  // Otherwise logged-in users would briefly see the guest version of each page.
  if (!checkedLogin) return null

  return (
    <LoginPromptProvider setUser={setUser}>
      <Header setUser={setUser} user={user} cartCount={cartCount}/>
      <HomePage setUser={setUser} user={user} onCartChange={refreshCartCount}/>
    </LoginPromptProvider>
  );
}

export default App;