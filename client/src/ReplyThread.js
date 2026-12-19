import React from 'react'
import Reply from './Reply';

// The replies under one review or comment, oldest first, each followed by the
// answers to it. It sits outside that post's card, so the post's Owner badge
// doesn't look like it covers the replies. `replies` is the whole thread as one list.
function ReplyThread({ replies = [], parent = null, user, onChange }) {
    const shown = replies.filter(reply => (reply.parent_id || null) === (parent?.id || null))
    if (shown.length === 0) return null

    return (
        <ul className='reply-thread' aria-label={parent ? `Replies to ${parent.user}` : 'Replies'}>
            {shown.map(reply => (
                <Reply key={reply.id} reply={reply} parent={parent} replies={replies} user={user} onChange={onChange} />
            ))}
        </ul>
    )
}

export default ReplyThread
