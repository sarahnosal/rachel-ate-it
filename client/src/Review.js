import React from 'react'
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Modal from './Modal';
import OwnerBadge from './OwnerBadge';
import ReplyButton from './ReplyButton';
import ReplyThread from './ReplyThread';
import { canReply, confirmDelete, repliesUpdater } from './replies';
import useEditor from './useEditor';
import { BUTTON_STYLES } from './buttonStyles';


function Review({review, setReviews, user, onUpdate}) {
    const editor = useEditor({
        url: `/reviews/${review.id}`,
        saved: {score: review.score, comment: review.comment},
        noun: 'review',
        onUpdate,
    })

    const changeReplies = repliesUpdater(setReviews, review.id)

    function handleDelete(id){
        if (!confirmDelete(review, 'review')) return

        fetch(`/reviews/${id}`,
        {
            method: "DELETE",
        })
        .then((r) => {
            if (r.ok) {
                setReviews((reviews) =>
                    reviews.filter((review) =>
                        review.id !== id)
                )
            }
        })
    }

    return (
        <div>
            <Box sx={{fontSize: '20px', fontFamily: 'Cormorant SC', border: 2, marginTop: '10px', padding: '10px', background: '#F0BEC8'}}>
            {review.by_owner && <OwnerBadge />}
            <span style={{marginBottom: '0px'}}><b>Score:</b> {review.score}/5</span>
            <br />
            <span style={{paddingBottom: '3px'}}><b>Comment:</b> {review.comment}</span>
            <br />
            <span style={{paddingBottom: '10px'}}>By: {review.user}</span><br /><br />
            <div className='post-actions'>
                {user?.id === review.user_id && <>
                    <Button variant='contained' sx={BUTTON_STYLES} onClick={editor.open}>Edit</Button>
                    <Button variant='contained' sx={BUTTON_STYLES} onClick={() => handleDelete(review.id)}>Delete</Button>
                </>}
                {canReply(review, user) &&
                    <ReplyButton url={`/reviews/${review.id}/replies`} post={review} user={user} onChange={changeReplies} />}
            </div>
            <Modal open={editor.isEditing}>
                <form className='edit-post-form' onSubmit={editor.save}>
                    <p className='edit-post-title'>Edit Your Review</p>
                    <label>Score (1 to 5)
                        <input
                            name='score'
                            type='number'
                            min='1'
                            max='5'
                            step='1'
                            required
                            autoFocus
                            value={editor.formData.score}
                            onChange={editor.handleChange}
                        />
                    </label>
                    <label>Comment
                        <textarea
                            name='comment'
                            rows='4'
                            required
                            value={editor.formData.comment}
                            onChange={editor.handleChange}
                        />
                    </label>
                    {editor.error && <p className='edit-post-error' role='alert'>{editor.error}</p>}
                    <div className='edit-post-buttons'>
                        <Button sx={BUTTON_STYLES} type='submit' disabled={editor.saving}>Submit</Button>
                        <Button sx={BUTTON_STYLES} onClick={editor.close} disabled={editor.saving}>Close</Button>
                    </div>
                </form>
            </Modal>
            </Box>
            <ReplyThread replies={review.replies} user={user} onChange={changeReplies} />
            <br />
        </div>
    )
}

export default Review