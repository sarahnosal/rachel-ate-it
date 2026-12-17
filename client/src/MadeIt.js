import React, { useLayoutEffect } from 'react'
import Box from '@mui/material/Box';
import { Link, useHistory, useLocation } from 'react-router-dom'
import CategoryFilter from './CategoryFilter'
import { CATEGORIES, categoryLabel } from './categories'

// The checked categories live in the URL (?category=cake,bars), so they survive a
// refresh and going back from an item's page. Unknown values are ignored.
function categoriesFromSearch(search) {
    const wanted = (new URLSearchParams(search).get('category') || '').split(',')
    return CATEGORIES.map(c => c.value).filter(v => wanted.includes(v))
}
 
function MadeIt({bakedGoods, user}){
    const history = useHistory()
    const location = useLocation()
    const scrollToId = location.state?.scrollToId
    const selected = categoriesFromSearch(location.search)
    const shown = selected.length === 0
        ? bakedGoods
        : bakedGoods.filter(bakedGood => selected.includes(bakedGood.category))

    function changeFilter(categories) {
        const search = categories.length ? `?category=${categories.join(',')}` : ''
        history.replace(location.pathname + search)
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
                    <CategoryFilter selected={selected} onChange={changeFilter} />
                    {user && user.admin && (
                        <Link to='/made-it/new' className='cart-checkout add-baked-good-link'>+ Add a baked good</Link>
                    )}
                </div>
            </div>
            {selected.length > 0 && (
                <p className='category-filter-summary' role='status'>
                    Showing {selected.map(categoryLabel).join(', ')}
                    {' '}({shown.length} {shown.length === 1 ? 'item' : 'items'})
                </p>
            )}
            {selected.length > 0 && shown.length === 0 && bakedGoods.length > 0 && (
                <p className='category-filter-empty'>
                    Nothing in {selected.length === 1 ? 'that category' : 'those categories'} yet.{' '}
                    <button type='button' className='order-action-link' onClick={() => changeFilter([])}>Show everything</button>
                </p>
            )}
            <ul className='bakedgoods-list'>
                {shown.map((bakedGood) => (
                   <Box key={bakedGood.id} id={`menu-item-${bakedGood.id}`} sx={{display: 'inline-flex', alignItems: 'center', padding: '20px'}} className='foodItem'>
                        <Link to={`/made-it/${bakedGood.id}`} ><img className='foodImage' src={bakedGood.image} alt={bakedGood.name}/></Link><br />
                        <Box sx={{display: 'block', maxWidth: '600px', padding: '25px'}}className='desc'>
                            <span className='foodName'>{bakedGood.name}</span><hr id='hr'/>
                            <span className='foodPrice'>It's yours for: ${bakedGood.price}</span><br /><br />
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