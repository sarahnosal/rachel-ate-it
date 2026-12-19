import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MAX_BODY, errorsFrom, fullMessageTime } from './messageHelpers'
import { CustomOrderForm, CustomItemCard } from './CustomOrder'

const REFRESH_EVERY = 30000 // ms; picks up replies while the thread is open

// /messages/:id: one conversation, with a box to reply. Opening it marks it read,
// and `onRead` updates the unread count in the header.
function ConversationPage({ user, onRead, bakedGoods, onCartChange }) {
    const { id } = useParams()
    const [conversation, setConversation] = useState(null)
    const [loadError, setLoadError] = useState('')
    const [reply, setReply] = useState('')
    const [errors, setErrors] = useState([])
    const [sending, setSending] = useState(false)
    const [offering, setOffering] = useState(false) // Rachel's custom order form is open
    const bottom = useRef(null)
    const messageCount = conversation?.messages.length

    const load = useCallback(() => {
        return fetch(`/conversations/${id}`)
            .then(r => r.ok ? r.json() : Promise.reject(r.status))
            .then(data => {
                setConversation(data)
                setLoadError('')
                onRead()
            })
            .catch(status => setLoadError(status === 404
                ? "This conversation doesn't exist, or isn't yours."
                : "Couldn't load this conversation. Please refresh to try again."))
    }, [id, onRead])

    useEffect(() => {
        load()
        // Check for replies while the page is open and visible.
        const timer = setInterval(() => { if (!document.hidden) load() }, REFRESH_EVERY)
        return () => clearInterval(timer)
    }, [load])

    // Show the newest message when the thread loads or grows.
    useEffect(() => {
        if (messageCount) bottom.current?.scrollIntoView({ block: 'nearest' })
    }, [messageCount])

    function handleSubmit(e) {
        e.preventDefault()
        setSending(true)
        setErrors([])
        fetch(`/conversations/${id}/messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ body: reply }),
        })
            .then(r => r.json().catch(() => ({})).then(data => ({ ok: r.ok, data })))
            .then(({ ok, data }) => {
                if (!ok) throw errorsFrom(data, "Couldn't send. Please try again.")
                setConversation(c => ({ ...c, messages: [...c.messages, data] }))
                setReply('')
            })
            .catch(err => setErrors(Array.isArray(err) ? err : ["Couldn't send. Please try again."]))
            .finally(() => setSending(false))
    }

    // Ctrl/Cmd+Enter sends, like most messaging apps. Plain Enter makes a new line.
    function handleKeyDown(e) {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && reply.trim() && !sending) handleSubmit(e)
    }

    // A failed refresh leaves the thread on screen; the next one tries again.
    if (loadError && !conversation) {
        return (
            <div className='messages-page'>
                <h2 id='food-title'>Messages</h2>
                <p className='messages-intro' role='alert'>{loadError}</p>
                <Link to='/messages' className='messages-back'>← All messages</Link>
            </div>
        )
    }
    if (!conversation) return <div className='messages-page'><p className='messages-intro'>Loading...</p></div>

    const otherName = user.admin ? conversation.customer_name : 'Rachel'

    return (
        <div className='messages-page conversation-page'>
            <Link to='/messages' className='messages-back'>← All messages</Link>
            <h2 id='food-title'>{conversation.subject}</h2>
            <p className='conversation-page-meta'>
                {user.admin && <>From {conversation.customer_name} (@{conversation.customer_username})</>}
                {user.admin && (conversation.baked_good || conversation.order_id) && ' · '}
                {conversation.baked_good && (
                    <>About <Link to={`/made-it/${conversation.baked_good.id}`}>{conversation.baked_good.name}</Link></>
                )}
                {conversation.order_id && (
                    <>About <Link to='/account'>Order #{conversation.order_id}</Link></>
                )}
            </p>

            <ol className='message-thread' aria-label={`Messages with ${otherName}`}>
                {conversation.messages.map(m => {
                    const mine = m.from_rachel === !!user.admin
                    return (
                        <li key={m.id} className={`message-bubble ${mine ? 'mine' : 'theirs'}`}>
                            <span className='message-sender'>{mine ? 'You' : m.sender_name}</span>
                            <p className='message-body'>{m.body}</p>
                            {m.custom_item && (
                                <CustomItemCard item={m.custom_item} user={user} customerName={conversation.customer_name}
                                    onChanged={load} onCartChange={onCartChange} />
                            )}
                            <time className='message-time' dateTime={m.created_at}>{fullMessageTime(m.created_at)}</time>
                        </li>
                    )
                })}
            </ol>
            <div ref={bottom} />

            {user.admin && (offering ? (
                <CustomOrderForm conversation={conversation} bakedGoods={bakedGoods}
                    onCancel={() => setOffering(false)}
                    onCreated={message => {
                        setConversation(c => ({ ...c, messages: [...c.messages, message] }))
                        setOffering(false)
                    }} />
            ) : (
                <div className='custom-order-start'>
                    <button type='button' className='cart-checkout add-baked-good-link' onClick={() => setOffering(true)}>
                        + Create custom order
                    </button>
                    <span className='checkout-optional'>Agreed on something? Put it in {conversation.customer_name}'s cart for checkout.</span>
                </div>
            ))}

            <form className='checkout-form message-reply' onSubmit={handleSubmit}>
                <label>
                    Reply to {otherName}
                    <textarea rows='4' value={reply} onChange={e => setReply(e.target.value)} onKeyDown={handleKeyDown}
                        maxLength={MAX_BODY} required placeholder='Write a reply...' />
                </label>
                {errors.length > 0 && (
                    <ul className='checkout-errors' role='alert'>
                        {errors.map(err => <li key={err}>{err}</li>)}
                    </ul>
                )}
                <button type='submit' className='cart-checkout' disabled={sending || !reply.trim()}>
                    {sending ? 'Sending...' : 'Send'}
                </button>
            </form>
        </div>
    )
}

export default ConversationPage
