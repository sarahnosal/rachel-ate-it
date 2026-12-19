import React, { useLayoutEffect } from 'react'
import Box from '@mui/material/Box';
import { Link, useHistory, useLocation } from 'react-router-dom'
import CategoryFilter from './CategoryFilter'
import MenuCartControl from './MenuCartControl'
import useMenuCart from './useMenuCart'
import { CATEGORIES, categoryLabel } from './categories'

// The checked categories live in the URL (?category=cake,bars), so they survive a
// refresh and going back from an item's page. Unknown values are ignored.
function categoriesFromSearch(search) {
    const wanted = (new URLSearchParams(search).get('category') || '').split(',')
    return CATEGORIES.map(c => c.value).filter(v => wanted.includes(v))
}
 
function MadeIt({bakedGoods, user, onCartChange}){
    const cart = useMenuCart(user, onCartChange)
    const history = useHistory()
    const location = useLocation()
    const scrollToId = location.state?.scrollToId
    const selected = categoriesFromSearch(location.search)
    // ?custom=1 narrows the menu to custom creations (showcases of finished custom orders).
    const customOnly = new URLSearchParams(location.search).get('custom') === '1'
    const filtering = selected.length > 0 || customOnly
    const shown = bakedGoods.filter(bakedGood =>
        (selected.length === 0 || selected.includes(bakedGood.category)) && (!customOnly || bakedGood.showcase))

    function changeFilter(categories, custom = customOnly) {
        const params = new URLSearchParams()
        if (categories.length) params.set('category', categories.join(','))
        if (custom) params.set('custom', '1')
        // Commas left as they are, so the address reads ?category=cake,bars.
        const search = params.toString().replace(/%2C/g, ',')
        history.replace(location.pathname + (search ? `?${search}` : ''))
    }

    // Back from editing: show that item, just under the sticky header. This runs before
    // paint so the top of the menu doesn't flash, then forgets the item so the Back
    // button and refresh don't jump to it again.
    useLayoutEffect(() => {
        if (!scrollToId) return
        const item = document.getElementById(`menu-item-${scrollToId}`)
        if (!item) return // the menu is still loading
        const headerHeight = document.querySelector('.header')?.offsetHeight || 0
        window.scrollTo(0, window.scrollY + item.getBoundingClientRect().top - headerHeight)
        history.replace(location.pathname + location.search)
    }, [scrollToId, bakedGoods, history, location.pathname, location.search])

    return (
        <div className='made-it'>
            <div className='made-it-header'>
                <h2 id='food-title'>Rachel Made It</h2>
                <div className='made-it-actions'>
                    <CategoryFilter selected={selected} onChange={changeFilter}
                        customOnly={customOnly} onCustomChange={custom => changeFilter(selected, custom)} />
                    {user && user.admin && (
                        <Link to='/made-it/new' className='cart-checkout add-baked-good-link'>+ Add a baked good</Link>
                    )}
                </div>
            </div>
            {filtering && (
                <p className='category-filter-summary' role='status'>
                    Showing {customOnly ? 'custom creations' : ''}
                    {customOnly && selected.length > 0 ? ' in ' : ''}
                    {selected.map(categoryLabel).join(', ')}
                    {' '}({shown.length} {shown.length === 1 ? 'item' : 'items'})
                </p>
            )}
            {filtering && shown.length === 0 && bakedGoods.length > 0 && (
                <p className='category-filter-empty'>
                    {customOnly
                        ? `No custom creations${selected.length ? ` in ${selected.length === 1 ? 'that category' : 'those categories'}` : ''} yet.`
                        : `Nothing in ${selected.length === 1 ? 'that category' : 'those categories'} yet.`}{' '}
                    <button type='button' className='order-action-link' onClick={() => changeFilter([], false)}>Show everything</button>
                </p>
            )}
            <ul className='bakedgoods-list'>
                {shown.map((bakedGood) => (
                   <Box key={bakedGood.id} id={`menu-item-${bakedGood.id}`} sx={{display: 'inline-flex', alignItems: 'center', padding: '20px'}} className='foodItem'>
                        <Link to={`/made-it/${bakedGood.id}`} ><img className='foodImage' src={bakedGood.image} alt={bakedGood.name}/></Link><br />
                        <Box sx={{display: 'block', maxWidth: '600px', padding: '25px'}}className='desc'>
                            <div className='food-title-row'>
                                <span className='foodName'>{bakedGood.name}</span>
                                {/* Showcases aren't for sale, and the admin doesn't shop. */}
                                {!bakedGood.showcase && !user?.admin && <MenuCartControl bakedGood={bakedGood} cart={cart} />}
                            </div>
                            <hr id='hr'/>
                            {bakedGood.showcase ? (
                                // A finished custom order: shown off, not sold. Customers ask for one like it.
                                <span className='foodPrice'>
                                    <span className='custom-badge showcase-badge'>Custom creation</span>{' '}
                                    {!user?.admin && (
                                        <Link className='showcase-ask' to={`/messages/new?baked_good_id=${bakedGood.id}`}>Ask Rachel for one like this</Link>
                                    )}
                                </span>
                            ) : (
                                <span className='foodPrice'>It's yours for: ${bakedGood.price}</span>
                            )}<br /><br />
                            <span className='foodDescription'>Description: {bakedGood.description}</span><br /><br /><br /><br />
                            {user && user.admin ? (
                                <div className='menu-item-actions'>
                                    <Link className='review-link' to={`/made-it/${bakedGood.id}`} >See the reviews!</Link>
                                    <Link className='review-link' to={{ pathname: `/made-it/${bakedGood.id}/edit`, state: { fromMenu: true } }}
                                        aria-label={`Edit the ${bakedGood.name} listing`}>Edit listing</Link>
                                </div>
                            ) : (
                                <Link className='review-link' to={`/made-it/${bakedGood.id}`} >See the reviews!</Link>
                            )}
                        </Box>
                   </Box> 
                ))}
            </ul>
        </div>
    )
}

export default MadeIt