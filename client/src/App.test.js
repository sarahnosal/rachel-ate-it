import React from 'react'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App'

test('shows the site to a guest', async () => {
    window.matchMedia = () => ({ matches: false })
    global.fetch = jest.fn(url => Promise.resolve({ ok: url !== '/me', json: () => Promise.resolve([]) }))

    render(<MemoryRouter><App /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Rachel Ate It!', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log In' })).toBeInTheDocument()
})
