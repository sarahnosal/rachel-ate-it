import React from 'react'
import Button from '@mui/material/Button';
import TextPopup from './TextPopup';
import useEditor from './useEditor';
import { BUTTON_STYLES } from './buttonStyles';

function ReplyButton({ url, to, onChange }) {
    const editor = useEditor({
        url,
        method: 'POST',
        saved: {body: ""},
        noun: 'reply',
        onUpdate: added => onChange(replies => [...replies, added]),
    })

    return (
        <>
            <Button variant='contained' sx={BUTTON_STYLES} onClick={editor.open}>Reply</Button>
            <TextPopup editor={editor} title={`Reply to ${to}`} label='Reply' name='body' />
        </>
    )
}

export default ReplyButton
