import React from 'react'
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextPopup from './TextPopup';
import OwnerBadge from './OwnerBadge';
import ReplyButton from './ReplyButton';
import ReplyThread from './ReplyThread';
import { canReply, confirmDelete, repliesUpdater } from './replies';
import useEditor from './useEditor';
import { BUTTON_STYLES } from './buttonStyles';


function Comment({comment, setComments, user, onUpdate}) {
    const editor = useEditor({
        url: `/comments/${comment.id}`,
        saved: {bcomment: comment.bcomment},
        noun: 'comment',
        onUpdate,
    })

    const changeReplies = repliesUpdater(setComments, comment.id)

    function handleDelete(id){
        if (!confirmDelete(comment, 'comment')) return
        fetch(`/comments/${id}`,
        {
            method: "DELETE",
        })
        .then((r) => {
            if (r.ok) {
                setComments((comments) =>
                    comments.filter((comment) =>
                        comment.id !== id)
                )
            }
        })
    }
    return (
        <div>
            <Box sx={{fontSize: '20px', fontFamily: 'Cormorant SC', border: 2, marginTop: '10px', padding: '10px', background: '#F0BEC8'}}>
            {comment.by_owner && <OwnerBadge />}
            <span><b>Comment:</b> {comment.bcomment}</span>
            <br />
            <span>By: {comment.user}</span><br /><br />
            <div className='post-actions'>
                {user?.id === comment.user_id && <>
                    <Button variant='contained' sx={BUTTON_STYLES} onClick={editor.open}>Edit</Button>
                    <Button variant='contained' sx={BUTTON_STYLES} onClick={() => handleDelete(comment.id)}>Delete</Button>
                </>}
                {canReply(comment, user) &&
                    <ReplyButton url={`/comments/${comment.id}/replies`} post={comment} user={user} onChange={changeReplies} />}
            </div>
            <TextPopup editor={editor} title='Edit Your Comment' label='Comment' name='bcomment' />
            </Box>
            <ReplyThread replies={comment.replies} user={user} onChange={changeReplies} />
            <br />
        </div>
    )
}

export default Comment