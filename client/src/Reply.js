import React, { useState } from 'react'
import Button from '@mui/material/Button';
import OwnerBadge from './OwnerBadge';
import TextPopup from './TextPopup';
import useEditor from './useEditor';
import { BUTTON_STYLES } from './buttonStyles';

function Reply({ reply, user, onChange }) {
    const [deleteFailed, setDeleteFailed] = useState(false)
    const editor = useEditor({
        url: `/replies/${reply.id}`,
        saved: {body: reply.body},
        noun: 'reply',
        onUpdate: updated => onChange(replies => replies.map(r => r.id === updated.id ? updated : r)),
    })

    function handleDelete() {
        setDeleteFailed(false)
        fetch(`/replies/${reply.id}`, { method: "DELETE" })
        .then((r) => {
            if (r.ok) onChange(replies => replies.filter(other => other.id !== reply.id))
            else setDeleteFailed(true)
        })
        .catch(() => setDeleteFailed(true))
    }

    return (
        <li className='reply'>
            {reply.by_owner && <OwnerBadge />}
            <span><b>Reply:</b> {reply.body}</span>
            <br />
            <span>By: {reply.user}</span>
            {user?.id === reply.user_id &&
                <div className='post-actions'>
                    <Button variant='contained' sx={BUTTON_STYLES} onClick={editor.open}>Edit</Button>
                    <Button variant='contained' sx={BUTTON_STYLES} onClick={handleDelete}>Delete</Button>
                </div>}
            {deleteFailed && <p className='reply-error' role='alert'>Couldn't delete your reply. Please try again.</p>}
            <TextPopup editor={editor} title='Edit Your Reply' label='Reply' name='body' />
        </li>
    )
}

export default Reply
