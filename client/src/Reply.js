import React, { useState } from 'react'
import Button from '@mui/material/Button';
import OwnerBadge from './OwnerBadge';
import TextPopup from './TextPopup';
import useEditor from './useEditor';
import ReplyButton from './ReplyButton';
import ReplyThread from './ReplyThread';
import { canReply, confirmDelete, withDescendants } from './replies';
import { BUTTON_STYLES } from './buttonStyles';

function Reply({ reply, parent, replies, user, onChange }) {
    const [deleteFailed, setDeleteFailed] = useState(false)
    // Answers directly to this one, which decide whether its author can answer back.
    const post = { ...reply, replies: replies.filter(r => r.parent_id === reply.id) }

    const editor = useEditor({
        url: `/replies/${reply.id}`,
        saved: {body: reply.body},
        noun: 'reply',
        onUpdate: updated => onChange(replies => replies.map(r => r.id === updated.id ? updated : r)),
    })

    function handleDelete() {
        // Deleting takes the answers under it too.
        const gone = withDescendants(replies, reply.id)
        if (!confirmDelete({ replies: gone.slice(1) }, 'reply')) return
        setDeleteFailed(false)
        fetch(`/replies/${reply.id}`, { method: "DELETE" })
        .then((r) => {
            if (r.ok) onChange(list => list.filter(other => !gone.includes(other.id)))
            else setDeleteFailed(true)
        })
        .catch(() => setDeleteFailed(true))
    }

    return (
        <li>
            <div className='reply'>
                {reply.by_owner && <OwnerBadge />}
                <span><b>Reply:</b> {reply.body}</span>
                <br />
                <span>By: {reply.user}{parent && `, replying to ${parent.user}`}</span>
                <div className='post-actions'>
                    {user?.id === reply.user_id && <>
                        <Button variant='contained' sx={BUTTON_STYLES} onClick={editor.open}>Edit</Button>
                        <Button variant='contained' sx={BUTTON_STYLES} onClick={handleDelete}>Delete</Button>
                    </>}
                    {canReply(post, user) &&
                        <ReplyButton url={`/replies/${reply.id}/replies`} post={post} user={user} onChange={onChange} />}
                </div>
                {deleteFailed && <p className='reply-error' role='alert'>Couldn't delete your reply. Please try again.</p>}
                <TextPopup editor={editor} title='Edit Your Reply' label='Reply' name='body' />
            </div>
            <ReplyThread replies={replies} parent={reply} user={user} onChange={onChange} />
        </li>
    )
}

export default Reply
