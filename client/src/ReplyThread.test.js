import React from 'react'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ReplyThread from './ReplyThread'
import { withDescendants } from './replies'

const replies = [
    { id: 1, parent_id: null, body: 'First', user_id: 2, user: 'Sam' },
    { id: 2, parent_id: 1, body: 'Second', user_id: 3, user: 'Pat' },
    { id: 3, parent_id: 2, body: 'Third', user_id: 2, user: 'Sam' },
]

test('nests answers, each with its own Reply button', () => {
    render(<MemoryRouter><ReplyThread replies={replies} user={{ id: 9 }} onChange={() => {}} /></MemoryRouter>)

    expect(screen.getAllByRole('button', { name: 'Reply' })).toHaveLength(3)
    expect(screen.getByRole('list', { name: 'Replies to Pat' })).toHaveTextContent('Third')
})

test('finds everything under a reply', () => {
    expect(withDescendants(replies, 2)).toEqual([2, 3])
})
