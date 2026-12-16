import './index.css';
import './mobile.css'
import React, { useCallback, useEffect, useState } from 'react'
import HomePage from './HomePage';
import Header from './Header';
import Login from './Login'


function App() {
  const [user, setUser] = useState(null)
  // auto login
  useEffect(() => {
    fetch('/me').then((r) => {
      if (r.ok) {
        r.json().then((user) => setUser(user))
      }
    })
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

  if (!user) return <Login setUser={setUser}/>

 

  if (user) return (
    <>
      <Header setUser={setUser} user={user} cartCount={cartCount}/>
      <HomePage setUser={setUser} user={user} onCartChange={refreshCartCount}/>
    </>
  );
}

export default App;