import React from 'react'
import Box from '@mui/material/Box';
import { Link} from 'react-router-dom'

function AteIt({blogs, user}) {

    return (
        <div className='ate-it'>
            <div className='made-it-header'>
                <h2 id='food-title'>Rachel Ate It</h2>
                {user && user.admin && (
                    <Link to='/ate-it/new' className='cart-checkout add-baked-good-link'>+ Add a new post</Link>
                )}
            </div>
            <ul className='blogs-list'>
                {blogs.map((blog) => (
                   <Box key={blog.id} sx={{display: 'inline-flex', alignItems: 'center', padding: '20px'}} className='blogItem'>
                        <Link to={`/ate-it/${blog.id}`}><img className='blogImage' src={blog.image} alt={blog.name}/></Link><br />
                        <Box sx={{display: 'block', maxWidth: '600px', padding: '25px'}}className='desc'>
                            <span className='blogName'>{blog.name}</span><hr id='hr'/>
                            <span className='blogRestaurant'>Where'd I Get This? {blog.restaurant}</span><br /><br />
                            <span className='blogDescription'>Description: {blog.description}</span><br /><br /><br />
                            <Link className='comment-link' to={`/ate-it/${blog.id}`} >Read more about this!</Link>

                        </Box>
                   </Box> 
                ))}
            </ul>
            
        </div>
    )
}

export default AteIt