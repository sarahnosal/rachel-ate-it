import React, {useState, useEffect, useRef} from 'react'
import {Link, Redirect, useParams} from 'react-router-dom'
import Box from '@mui/material/Box';
import Modal from './Modal'
import Review from './Review'
import Button from '@mui/material/Button';
import { useRequireLogin } from './LoginPrompt'

const postToCart = bakedGoodId => fetch('/cart_items', {
    method: 'POST',
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ baked_good_id: bakedGoodId, quantity: 1 }),
})

function BakedGoodPage({user, onCartChange}){
    const { id } = useParams()
    const [bakedGood, setBakedGood]= useState({})
    const [isOpen, setIsOpen] = useState(false)
    const [score, setScore] = useState("")
    const [comment, setComment] = useState("")
    const [reviews, setReviews] = useState([])
    const [errors, setErrors] = useState([])
    const requireLogin = useRequireLogin()
    const addAfterLogin = useRef(false)
    // This baked good's entry in the user's cart: undefined while loading,
    // null when it isn't in the cart, otherwise the cart item ({ id, quantity, ... })
    const [cartItem, setCartItem] = useState(undefined)
    const [cartBusy, setCartBusy] = useState(false)
    const [cartError, setCartError] = useState("")
       
    useEffect(() => {
        fetch(`/baked_goods/${id}`)
        .then(r=>r.json())
        .then(data => {
            setBakedGood(data)
            setReviews(data.reviews)
        })
        // Again after logging in: a custom item only loads for its customer and Rachel.
    }, [id, user?.id])

    useEffect(() => {
        const adding = addAfterLogin.current
        addAfterLogin.current = false
        setCartError("")
        // Guests and the admin have no cart
        if (!user || user.admin) {
            setCartItem(null)
            return
        }
        let current = true
        setCartItem(undefined)
        fetch('/cart_items')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(async items => {
            let item = items.find(i => i.baked_good_id === Number(id)) || null
            // Finish the Add to Cart they logged in for. If it was already in their cart
            // from before, leave the quantity alone.
            if (adding && !item) {
                const r = await postToCart(Number(id))
                if (!r.ok) throw new Error()
                item = await r.json()
                onCartChange()
            }
            if (current) setCartItem(item)
        })
        .catch(() => {
            if (!current) return
            setCartItem(null)
            if (adding) setCartError("Couldn't update your cart. Please try again.")
        })
        return () => { current = false }
    }, [id, user, onCartChange])

    function promptForCart() {
        requireLogin('Log in to add this to your cart.', () => { addAfterLogin.current = true })
    }

    // Runs one cart request; `apply` turns the response into the new cartItem.
    function updateCart(request, apply) {
        setCartBusy(true)
        setCartError("")
        request()
        .then(async r => {
            if (r.status === 401) return promptForCart()
            if (!r.ok) throw new Error()
            setCartItem(await apply(r))
            onCartChange()
        })
        .catch(() => setCartError("Couldn't update your cart. Please try again."))
        .finally(() => setCartBusy(false))
    }

    const jsonRequest = (url, method, body) => () => fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    })

    function addToCart() {
        if (!user) return promptForCart()
        updateCart(() => postToCart(bakedGood.id), r => r.json())
    }

    function changeCartQuantity(quantity) {
        if (quantity < 1) {
            // Going below 1 takes it out of the cart, which brings back Add to Cart
            updateCart(() => fetch(`/cart_items/${cartItem.id}`, { method: 'DELETE' }), () => null)
        } else {
            updateCart(jsonRequest(`/cart_items/${cartItem.id}`, 'PATCH', { quantity }), r => r.json())
        }
    }

    function closeModal() {
        setIsOpen(false)
        setScore("")
        setComment("")
        setErrors([])
    }

    function handleUpdate(updatedReview){
        setReviews((reviews) => 
            reviews.map((review) => {
                return review.id === updatedReview.id ? updatedReview : review
            }))
    }


    function onSubmit(e){
        e.preventDefault()
        fetch('/reviews', {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                "review": {
                    baked_good_id: bakedGood.id,
                    user_id: user.id,
                    score: score,
                    comment: comment
                }
            }),
        })
        .then((r) => {
            if (r.status === 401) {
                requireLogin('Log in to post your review.')
            } else if (r.ok) {
                r.json().then((data) => {
                    setReviews([data,...reviews])
                    closeModal()
                })
            } else {
                r.json().then((err) => {
                    setErrors(err.errors)
                })
            }
        })
    }

    // Custom orders live in the conversation they came from, not on a menu page.
    if (bakedGood.custom && bakedGood.conversation_id) {
        return <Redirect to={`/messages/${bakedGood.conversation_id}`} />
    }

    if (reviews != null) {
        
        return (
            <div >
                <h2 id='bg-title'>{bakedGood.name}</h2><hr />
                <div className='bg-page' >
                    <img id='bg-image' src={bakedGood.image} alt={bakedGood.name} />
                    <div>
                        {bakedGood.showcase
                            ? <span className='custom-badge showcase-badge'>Custom creation</span>
                            : <span id='bg-price'>Price: ${bakedGood.price}</span>}&nbsp;&nbsp;&nbsp;
                        {user && user.admin ? (
                            <Link to={`/made-it/${id}/edit`} className='cart-checkout add-baked-good-link edit-listing-link'>Edit listing</Link>
                        ) : bakedGood.showcase ? (
                            <Link to={`/messages/new?baked_good_id=${id}`} className='cart-checkout add-baked-good-link'>Ask Rachel for one like this</Link>
                        ) : cartItem ? (
                            <span className='cart-stepper' role='group' aria-label={`${bakedGood.name} in your cart`}>
                                <button onClick={() => changeCartQuantity(cartItem.quantity - 1)} disabled={cartBusy}
                                    aria-label={cartItem.quantity === 1 ? 'Remove from cart' : 'Remove one'}>−</button>
                                <span className='cart-stepper-count' aria-live='polite'>{cartItem.quantity}</span>
                                <button onClick={() => changeCartQuantity(cartItem.quantity + 1)} disabled={cartBusy}
                                    aria-label='Add one more'>+</button>
                            </span>
                        ) : (
                            <Button variant='contained'sx={[{
                                '&:hover': {
                                    backgroundColor: '#F0BEC8', border: 1, borderColor: '#DD798C'
                                },
                            }, {fontWeight: 'bold', fontFamily: 'Cormorant SC', color: '#1D6947', background: '#DD798C'}]}
                            onClick={addToCart} disabled={cartBusy || cartItem === undefined}>Add to Cart</Button>
                        )}
                        {cartError && <span className='cart-message'>{cartError}</span>}
                        {bakedGood.showcase && (
                            <p className='ask-rachel'>Rachel made this as a custom order. Ask her about making one for you.</p>
                        )}
                        {!user?.admin && !bakedGood.showcase && (
                            <p className='ask-rachel'>
                                Want it a different size or flavor, or a big batch?{' '}
                                <Link to={`/messages/new?baked_good_id=${id}`}>Ask Rachel about this</Link>
                            </p>
                        )}
                        <br />< br/>
                        <p id='bg-description'>Description: {bakedGood.description}</p><br />
                        <Button variant='contained' sx={[{
                            '&:hover': {
                                backgroundColor: '#F0BEC8', border: 1, borderColor: '#DD798C'
                            },
                        }, {fontWeight: 'bold', fontFamily: 'Cormorant SC', color: '#1D6947', background: '#DD798C'}]}
                        onClick={() => user ? setIsOpen(!isOpen) : requireLogin('Log in to leave a review.', () => setIsOpen(true))}>Create Review</Button><br /><br />
                        <Box id='bg-reviews'>
                            Reviews: 
                            {
                                reviews.map((review) => (
                                    <Review
                                            key={review.id}
                                            review={review}
                                            setReviews={setReviews} 
                                            user={user}
                                            comment={comment} setComment={setComment}
                                            onUpdate={handleUpdate}
                                           />))
                                }
                        </Box>
                        <Modal open={isOpen}>
                            {errors.map((e)=> <p key={e}>{e}</p>)}
                            <form className='review-form' onSubmit={onSubmit}>
                                <p style={{marginTop: 0, fontWeight: 'bold'}}>Leave a review!</p>
                                <div className='form-input'>
                                    <label className='score-input'style={{textAlign: 'center', marginRight: '5px'}}>Score: </label>
                                    <input
                                        style={{marginRight: '5px'}}
                                        type='number'
                                        min='1'
                                        max='5'
                                        step='1'
                                        required
                                        value={score}
                                        onChange={(event) => setScore(event.target.value)}
                                    />
                                    <label style={{marginBottom: 0, marginRight: '5px'}}>Comment:</label>
                                    <textarea
                                        type='textarea'
                                        value={comment}
                                        onChange={(event) => setComment(event.target.value)}
                                    />
                                </div>
                                <div className='form-buttons'>
                                    <Button sx={[{
                                                    '&:hover': {backgroundColor: '#F0BEC8', 
                                                    border: 1, 
                                                    borderColor: '#DD798C'},
                                                    }, 
                                                    {fontWeight: 'bold', 
                                                    fontFamily: 'Cormorant SC', 
                                                    color: '#1D6947', 
                                                    background: '#DD798C'}]}
                                        type="submit" >Submit</Button>&nbsp;&nbsp;
                                    <Button sx={[{
                                                '&:hover': {backgroundColor: '#F0BEC8', 
                                                border: 1, 
                                                borderColor: '#DD798C'},
                                                }, 
                                                {fontWeight: 'bold', 
                                                fontFamily: 'Cormorant SC', 
                                                color: '#1D6947', 
                                                background: '#DD798C'}]}
                                        onClick={() => closeModal()} >Close</Button>
                                </div>
                            </form>
                            
                        </Modal>
                    </div>
                    
                </div>
            </div>
        )
    } else return (
        <div></div>
    )
}

export default BakedGoodPage