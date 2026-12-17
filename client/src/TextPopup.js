import React from 'react'
import Button from '@mui/material/Button';
import Modal from './Modal';
import { BUTTON_STYLES } from './buttonStyles';

// A focused textarea puts the cursor before the text; people usually want to add to the end.
function cursorToEnd(e) {
    const end = e.target.value.length
    e.target.setSelectionRange(end, end)
}

// The popup for writing one piece of text: editing a comment, or writing or editing a reply.
// `editor` comes from useEditor and `name` is the field it saves.
function TextPopup({ editor, title, label, name }) {
    return (
        <Modal open={editor.isEditing}>
            <form className='edit-post-form' onSubmit={editor.save}>
                <p className='edit-post-title'>{title}</p>
                <label>{label}
                    <textarea
                        name={name}
                        rows='4'
                        required
                        autoFocus
                        onFocus={cursorToEnd}
                        value={editor.formData[name]}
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
    )
}

export default TextPopup
