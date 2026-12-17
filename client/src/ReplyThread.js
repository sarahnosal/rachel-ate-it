import React from 'react'
import Reply from './Reply';

// The replies under one review or comment, oldest first. It sits outside that post's card,
// so the post's Owner badge doesn't look like it covers the replies.
function ReplyThread({ replies = [], user, onChange }) {
    if (replies.length === 0) return null

    return (
        <ul className='reply-thread' aria-label='Replies'>
            {replies.map(reply => <Reply key={reply.id} reply={reply} user={user} onChange={onChange} />)}
        </ul>
    )
}

export default ReplyThread
