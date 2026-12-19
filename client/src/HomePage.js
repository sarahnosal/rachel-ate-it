
import React, { useEffect, useState } from 'react'
import { Route, Redirect } from 'react-router-dom'
import Carousel from './Carousel'
import About from './About'
import MadeIt from './MadeIt'
import AteIt from './AteIt'
import BakedGoodPage from './BakedGoodPage'
import BlogPage from './BlogPage'
import Account from './Account'
import Cart from './Cart'
import Checkout from './Checkout'
import CheckoutComplete from './CheckoutComplete'
import AddBakedGood from './AddBakedGood'
import AddBlogPost from './AddBlogPost'
import EditBakedGood from './EditBakedGood'
import LoginRequired from './LoginRequired'
import SearchResults from './SearchResults'
import Messages from './Messages'
import NewMessage from './NewMessage'
import ConversationPage from './ConversationPage'

// Fewer, bigger photos on upright phones and tablets. mobile.css stretches them to fill
// the screen at the same sizes, so change both together.
function photosAcross() {
    if (window.matchMedia('(max-width: 600px) and (orientation: portrait)').matches) return 2
    if (window.matchMedia('(max-width: 900px) and (orientation: portrait)').matches) return 3
    return 4
}

function HomePage({user, onCartChange, onMessagesRead, newOrders, onOrdersSeen, orderUpdated, onOrderUpdatesSeen}) {
    const [blogs, setBlogs] = useState([])
    const [bakedGoods, setBakedGoods] = useState([])
    const [across, setAcross] = useState(photosAcross)

    useEffect(() => {
        const update = () => setAcross(photosAcross())
        window.addEventListener('resize', update)
        return () => window.removeEventListener('resize', update)
    }, [])

    useEffect(() => {
        fetch('/blogs')
        .then(r => r.json())
        .then(data => {
            setBlogs(data)
        })
    },[])

    useEffect(() => {
        fetch('/baked_goods')
        .then(r => r.json())
        .then(data => {
            setBakedGoods(data)
        })
    },[])

    // Guests can log in from here, so the admin's bookmarks still work.
    function adminOnly(page, backTo) {
        if (!user) return <LoginRequired title='Shop admin' message='Log in with the shop account to use this page.' />
        return user.admin ? page : <Redirect to={backTo} />
    }

    return (
        <div >
            <Route exact path={['/', '/home']}>
                <div className='home'>
                <p className='blurb'>Welcome to Rachel Ate It! Here you can explore the various baked goods that Rachel has made as well as the highlights of all the delicious dishes she's eaten. </p>
                <h2 id='food-title'>Rachel Made It!</h2>
                <div className='home-carousel'>
                    {bakedGoods.length > 0 ?
                    <Carousel key={`${across}-${bakedGoods.length}`} items={bakedGoods} basePath='/made-it' show={across} infiniteLoop={true}/> : <p>Baked Goods Loading...</p>}
                </div>
                <h2 id='blog-title'>Rachel Ate It!</h2>
                <div className='home-carousel'>
                    {blogs.length > 0 ?
                    <Carousel key={`${across}-${blogs.length}`} items={blogs} basePath='/ate-it' show={across} infiniteLoop={true}/> : <p>Blogs Loading....</p>}
                </div>
                </div>

            </Route>
            <Route exact path='/made-it'>
                <MadeIt bakedGoods={bakedGoods} user={user} onCartChange={onCartChange} />
            </Route>
            <Route exact path='/made-it/new'>
                {adminOnly(<AddBakedGood onAdded={bg => setBakedGoods(goods => [...goods, bg])} />, '/made-it')}
            </Route>
            <Route exact path='/made-it/:id(\d+)/edit'>
                {adminOnly(<EditBakedGood onUpdated={bg => setBakedGoods(goods => goods.map(g => g.id === bg.id ? bg : g))} />, '/made-it')}
            </Route>
            <Route exact path='/ate-it'>
                <AteIt blogs={blogs} user={user} />
            </Route>
            <Route exact path='/ate-it/new'>
                {adminOnly(<AddBlogPost onAdded={blog => setBlogs(posts => [...posts, blog])} />, '/ate-it')}
            </Route>
            <Route exact path='/messages'>
                {user
                    ? <Messages user={user} />
                    : <LoginRequired title='Messages' message='Log in to message Rachel about custom orders and baked goods.' />}
            </Route>
            <Route exact path='/messages/new'>
                {!user
                    ? <LoginRequired title='Message Rachel' message='Log in to message Rachel about custom orders and baked goods.' />
                    : user.admin ? <Redirect to='/messages' /> : <NewMessage bakedGoods={bakedGoods} onSent={onMessagesRead} />}
            </Route>
            <Route exact path='/messages/:id(\d+)'>
                {user
                    ? <ConversationPage user={user} onRead={onMessagesRead} bakedGoods={bakedGoods} onCartChange={onCartChange} />
                    : <LoginRequired title='Messages' message='Log in to see your messages.' />}
            </Route>
            <Route exact path='/search'>
                <SearchResults bakedGoods={bakedGoods} blogs={blogs} />
            </Route>
            <Route exact path='/about'>
                <About />
            </Route>
            <Route exact path='/account'>
                {user
                    ? <Account user={user} newOrders={newOrders} onOrdersSeen={onOrdersSeen}
                        orderUpdated={orderUpdated} onOrderUpdatesSeen={onOrderUpdatesSeen}/>
                    : <LoginRequired title='Your Account' buttonText='Login/Signup'
                        message='Log in or create an account to see your orders, reviews and comments.' />}
            </Route>
            {user?.admin ? (
                // The admin doesn't shop; send cart and checkout links to the orders list.
                <Route exact path={['/cart', '/checkout', '/checkout/complete']}>
                    <Redirect to='/account' />
                </Route>
            ) : (
                <>
                    <Route exact path='/cart'>
                        {user
                            ? <Cart onCartChange={onCartChange} />
                            : <LoginRequired title='Your Cart' message='Log in to see your cart.' />}
                    </Route>
                    <Route exact path='/checkout/complete'>
                        {user
                            ? <CheckoutComplete onCartChange={onCartChange} />
                            : <LoginRequired title='Checkout' message='Log in to see your order.' />}
                    </Route>
                    <Route exact path='/checkout'>
                        {user
                            ? <Checkout user={user} />
                            : <LoginRequired title='Checkout' message='Log in to check out.' />}
                    </Route>
                </>
            )}
            <Route exact path='/made-it/:id(\d+)'>
                    <BakedGoodPage user={user} onCartChange={onCartChange} />
            </Route>
            <Route exact path='/ate-it/:id(\d+)'>
                    <BlogPage user={user}/>
            </Route>

        </div>
    )
}

export default HomePage