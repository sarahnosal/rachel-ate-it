import React, { useLayoutEffect } from 'react'
import Box from '@mui/material/Box';
import { Link, useHistory, useLocation } from 'react-router-dom'

 
function MadeIt({bakedGoods, user}){
    const history = useHistory()
    const location = useLocation()
    const scrollToId = location.state?.scrollToId

    // Back from editing: show that item, just under the sticky header. This runs before
    // paint so the top of the menu doesn't flash, then forgets the item so the Back
    // button and refresh don't jump to it again.
    useLayoutEffect(() => {
        if (!scrollToId) return
        const item = document.getElementById(`menu-item-${scrollToId}`)
        if (!item) return // the menu is still loading
        const headerHeight = document.querySelector('.header')?.offsetHeight || 0
        window.scrollTo(0, window.scrollY + item.getBoundingClientRect().top - headerHeight)
        history.replace(location.pathname)
    }, [scrollToId, bakedGoods, history, location.pathname])

    return (
        <div className='made-it'>
            <div className='made-it-header'>
                <h2 id='food-title'>Rachel Made It</h2>
                {user && user.admin && (
                    <Link to='/made-it/new' className='cart-checkout add-baked-good-link'>+ Add a baked good</Link>
                )}
            </div>
            <ul className='bakedgoods-list'>
                {bakedGoods.map((bakedGood) => (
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