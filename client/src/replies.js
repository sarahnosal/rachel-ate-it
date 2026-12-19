// Helpers for the reply threads under reviews and comments.

// Replies are for other people's posts, and for authors answering those who replied to theirs.
// The server enforces the same rule; this only decides whether to show the button.
// Guests see it on every post, and are asked to log in.
export function canReply(post, user) {
    if (!user) return true
    return post.user_id !== user.id || (post.replies || []).some(reply => reply.user_id !== user.id)
}

// Returns a function that changes one post's thread within its list.
export function repliesUpdater(setList, id) {
    return change => setList(list =>
        list.map(post => post.id === id ? {...post, replies: change(post.replies || [])} : post))
}

// Deleting a post takes other people's replies with it, so check first.
export function confirmDelete(post, noun) {
    const count = (post.replies || []).length
    if (count === 0) return true
    const replies = count === 1 ? 'the reply' : `the ${count} replies`
    return window.confirm(`Delete your ${noun}? This also deletes ${replies} under it.`)
}

// The ids of a reply and everything under it.
export function withDescendants(replies, id) {
    return replies.filter(r => r.parent_id === id)
        .reduce((ids, child) => ids.concat(withDescendants(replies, child.id)), [id])
}
