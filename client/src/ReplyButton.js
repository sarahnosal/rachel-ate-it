import React from 'react'
import Button from '@mui/material/Button';
import TextPopup from './TextPopup';
import useEditor from './useEditor';
import { useRequireLogin } from './LoginPrompt';
import { canReply } from './replies';
import { BUTTON_STYLES } from './buttonStyles';

function ReplyButton({ url, post, user, onChange }) {
    const requireLogin = useRequireLogin()
    const editor = useEditor({
        url,
        method: 'POST',
        saved: {body: ""},
        noun: 'reply',
        onUpdate: added => onChange(replies => [...replies, added]),
    })

    function handleClick() {
        if (user) return editor.open()
        requireLogin('Log in to reply.', loggedIn => {
            // It may turn out to be their own post.
            if (canReply(post, loggedIn)) editor.open()
        })
    }

    return (
        <>
            <Button variant='contained' sx={BUTTON_STYLES} onClick={handleClick}>Reply</Button>
            <TextPopup editor={editor} title={`Reply to ${post.user}`} label='Reply' name='body' />
        </>
    )
}

export default ReplyButton
