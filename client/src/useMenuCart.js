import { useCallback, useEffect, useRef, useState } from 'react'
import { useRequireLogin } from './LoginPrompt'

const send = (url, method, body) => fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
})

// The cart, for adding to it straight from the menu list. Works like the button on an
// item's own page: Add to Cart turns into a − / + stepper, and guests are asked to log in.
function useMenuCart(user, onCartChange) {
    const requireLogin = useRequireLogin()
    const addAfterLogin = useRef(null) // the baked good a guest clicked
    // Cart items by baked good id; null while loading.
    const [cart, setCart] = useState(null)
    const [busy, setBusy] = useState([]) // baked good ids with a request on the way
    const [errors, setErrors] = useState({})

    const setLine = useCallback((bakedGoodId, line) => setCart(cart => ({ ...cart, [bakedGoodId]: line })), [])

    // Runs one cart request; `apply` turns the response into the item's new cart line.
    const run = useCallback((bakedGoodId, request, apply) => {
        setBusy(ids => [...ids, bakedGoodId])
        setErrors(errors => ({ ...errors, [bakedGoodId]: '' }))
        request()
        .then(async r => {
            if (r.status === 401) return requireLogin('Log in to add this to your cart.')
            if (!r.ok) throw new Error()
            setLine(bakedGoodId, await apply(r))
            onCartChange()
        })
        .catch(() => setErrors(errors => ({ ...errors, [bakedGoodId]: "Couldn't update your cart. Please try again." })))
        .finally(() => setBusy(ids => ids.filter(id => id !== bakedGoodId)))
    }, [requireLogin, setLine, onCartChange])

    const add = useCallback(bakedGoodId =>
        run(bakedGoodId, () => send('/cart_items', 'POST', { baked_good_id: bakedGoodId, quantity: 1 }), r => r.json()),
        [run])

    useEffect(() => {
        const wanted = addAfterLogin.current
        addAfterLogin.current = null
        // Guests and the admin have no cart.
        if (!user || user.admin) { setCart({}); return }
        let current = true
        setCart(null)
        fetch('/cart_items')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(items => {
            if (!current) return
            setCart(Object.fromEntries(items.map(i => [i.baked_good_id, i])))
            // Finish the click they logged in for, unless it's already in their cart.
            if (wanted && !items.some(i => i.baked_good_id === wanted)) add(wanted)
        })
        .catch(() => { if (current) setCart({}) })
        return () => { current = false }
    }, [user, add])

    return {
        line: id => cart?.[id],
        loading: cart === null,
        busy: id => busy.includes(id),
        error: id => errors[id],
        add: id => user ? add(id) : requireLogin('Log in to add this to your cart.', () => { addAfterLogin.current = id }),
        change: (id, quantity) => {
            const url = `/cart_items/${cart[id].id}`
            // Going below 1 takes it out of the cart, which brings back Add to Cart.
            if (quantity < 1) run(id, () => send(url, 'DELETE'), () => undefined)
            else run(id, () => send(url, 'PATCH', { quantity }), r => r.json())
        },
    }
}

export default useMenuCart
