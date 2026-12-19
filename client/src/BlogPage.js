import React, {useState, useEffect} from 'react'
import { useParams } from 'react-router-dom'
import Box from '@mui/material/Box';
import Modal from './Modal'
import Comment from './Comment'
import Button from '@mui/material/Button';
import { useRequireLogin } from './LoginPrompt'


function BlogPage({user}){
    const { id } = useParams()
    const requireLogin = useRequireLogin()
    const [blogPost, setBlogPost] = useState({})
    const [isOpen, setIsOpen] = useState(false)
    const [bcomment, setBcomment] = useState("")
    const [comments, setComments] = useState([])
    const [errors, setErrors] = useState([])

    useEffect(() => {
        fetch(`/blogs/${id}`)
        .then(r=>r.json())
        .then(data => {
            setBlogPost(data)
            setComments(data.comments)
        })
    }, [id])

    function closeModal() {
        setIsOpen(false)
        setBcomment("")
        setErrors([])
    }
    function handleUpdate(updatedComment){
        setComments((comments) => 
            comments.map((comment) => {
                return comment.id === updatedComment.id ? updatedComment : comment
            }))
    }
    function onSubmit(e){
        e.preventDefault()
        fetch('/comments', {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                "comment": {
                    blog_id: blogPost.id,
                    user_id: user.id,
                    bcomment: bcomment
                }
            }),
        })
        .then((r) => {
            if (r.status === 401) {
                requireLogin('Log in to post your comment.')
            } else if (r.ok) {
                r.json().then((data) => {
                    setComments([data,...comments])
                    closeModal()
                })
            } else {
                r.json().then((err) => {
                    setErrors(err.errors)
                })
            }
        })
    }
    if (comments != null) {
        return(
            <div >
                <h2 id='bp-title'>{blogPost.name}</h2>
                <div className='bp-page' >
                    <img id='bp-image' src={blogPost.image} alt={blogPost.name}/>
                    <div>
                        <p id='bp-restaurant'>Restaurant: {blogPost.restaurant} </p><br />
                        <p id='bp-post'>{blogPost.post}</p><br />
                        <Button variant='contained'sx={[{
                            '&:hover': {
                                backgroundColor: '#F0BEC8', border: 1, borderColor: '#DD798C'
                            },
                        }, {fontWeight: 'bold', fontFamily: 'Cormorant SC', color: '#1D6947', background: '#DD798C'}]}
                        onClick={() => user ? setIsOpen(!isOpen) : requireLogin('Log in to leave a comment.', () => setIsOpen(true))}>Create Comment</Button><br /><br />
                        <Box id='bp-comments'>
                            Comments:
                            {
                                comments.map((comment) => (
                                    <Comment key={comment.id} comment={comment} user={user} setComments={setComments} onUpdate={handleUpdate}/>))
                            }
                        </Box>
                        <Modal open={isOpen}>
                            {errors.map((e) => <p key={e}>{e}</p>)}
                            <form onSubmit={onSubmit}>
                                <p style={{marginTop: 0, fontWeight: 'bold', textAlign: 'center'}}>Leave a comment!</p>
                                <div className='form-input'>
                                    <label style={{marginBottom: 0, marginRight: '5px', paddingTop: '5px'}}>Comment: </label>
                                    <textarea 
                                    type='textarea'
                                    value={bcomment}
                                    onChange={(event) => setBcomment(event.target.value)}
                                    />
                                </div>
                                <div className='comment-buttons'>
                                    <Button sx={[{
                                                '&:hover': {backgroundColor: '#F0BEC8', 
                                                border: 1, 
                                                borderColor: '#DD798C'},
                                                }, 
                                                {fontWeight: 'bold', 
                                                fontFamily: 'Cormorant SC', 
                                                color: '#1D6947', 
                                                background: '#DD798C'}]}
                                    type='submit' >Submit</Button>&nbsp;&nbsp;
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

export default BlogPage