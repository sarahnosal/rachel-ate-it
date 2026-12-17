import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { aboutText, messageTime } from './messageHelpers'

// /messages: a customer's conversations with Rachel, or Rachel's inbox of all of them.
function Messages({ user }) {
    const [conversations, setConversations] = useState(null)
    const [error, setError] = useState('')

    useEffect(() => {
        fetch('/conversations')
            .then(r => r.ok ? r.json() : Promise.reject())
            .then(setConversations)
            .catch(() => setError("Couldn't load your messages. Please refresh to try again."))
    }, [])

    const unread = conversations ? conversations.filter(c => c.unread).length : 0

    return (
        <div className='messages-page'>
            <div className='made-it-header'>
                <h2 id='food-title'>{user.admin ? 'Customer Messages' : 'Messages'}</h2>
                {!user.admin && (
                    <Link to='/messages/new' className='cart-checkout add-baked-good-link'>+ New message</Link>
                )}
            </div>
            {!user.admin && (
                <p className='messages-intro'>
                    Looking for something special, a custom order or a question about your order? Send Rachel a message.
                </p>
            )}
            {error ? (
                <p className='messages-intro' role='alert'>{error}</p>
            ) : !conversations ? (
                <p className='messages-intro'>Loading...</p>
            ) : conversations.length === 0 ? (
                <p className='messages-intro'>
                    {user.admin ? 'No messages from customers yet.' : "You haven't sent Rachel any messages yet."}
                </p>
            ) : (
                <>
                    {unread > 0 && <p className='messages-intro' role='status'>{unread} unread</p>}
                    <ul className='conversation-list'>
                        {conversations.map(c => (
                            <li key={c.id}>
                                <Link to={`/messages/${c.id}`} className={`conversation-row${c.unread ? ' unread' : ''}`}>
                                    {c.baked_good
                                        ? <img src={c.baked_good.image} alt='' className='conversation-thumb' />
                                        : <span className='conversation-thumb conversation-thumb-empty' aria-hidden='true'>✉</span>}
                                    <span className='conversation-text'>
                                        <span className='conversation-top'>
                                            <span className='conversation-subject'>
                                                {c.unread && <span className='unread-dot' aria-label='Unread' />}
                                                {c.subject}
                                            </span>
                                            <span className='conversation-time'>{messageTime(c.last_message_at)}</span>
                                        </span>
                                        <span className='conversation-meta'>
                                            {[user.admin && `${c.customer_name} (@${c.customer_username})`, aboutText(c)]
                                                .filter(Boolean).join(' · ')}
                                        </span>
                                        {c.preview && (
                                            <span className='conversation-preview'>
                                                {c.preview.from_rachel ? (user.admin ? 'You: ' : 'Rachel: ') : (user.admin ? '' : 'You: ')}
                                                {c.preview.body}
                                            </span>
                                        )}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    )
}

export default Messages
