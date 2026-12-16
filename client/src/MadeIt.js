import React, {  } from 'react'
import Box from '@mui/material/Box';
import { Link} from 'react-router-dom'

 
function MadeIt({bakedGoods, user}){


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
                   <Box key={bakedGood.id} sx={{display: 'inline-flex', alignItems: 'center', padding: '20px'}} className='foodItem'>
                        <Link to={`/made-it/${bakedGood.id}`} ><img className='foodImage' src={bakedGood.image} alt={bakedGood.name}/></Link><br />
                        <Box sx={{display: 'block', maxWidth: '600px', padding: '25px'}}className='desc'>
                            <span className='foodName'>{bakedGood.name}</span><hr id='hr'/>
                            <span className='foodPrice'>It's yours for: ${bakedGood.price}</span><br /><br />
                            <span className='foodDescription'>Description: {bakedGood.description}</span><br /><br /><br /><br />
                            <Link className='review-link' to={`/made-it/${bakedGood.id}`} >See the reviews!</Link>
                        </Box>
                   </Box> 
                ))}
            </ul>
        </div>
    )
}

export default MadeIt