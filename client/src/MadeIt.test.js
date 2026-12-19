import React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import MadeIt from './MadeIt'
import { LoginPromptProvider } from './LoginPrompt'

const goods = [
    { id: 1, name: 'Cake', price: 50, description: 'd', image: '/a.jpg', category: 'cake' },
    { id: 2, name: 'Old custom', description: 'd', image: '/b.jpg', showcase: true },
]
const ok = data => Promise.resolve({ ok: true, json: () => Promise.resolve(data) })

const renderMenu = (user, onCartChange = () => {}) => render(
    <MemoryRouter>
        <LoginPromptProvider setUser={() => {}}>
            <MadeIt bakedGoods={goods} user={user} onCartChange={onCartChange} />
        </LoginPromptProvider>
    </MemoryRouter>
)

test('adds an item to the cart from the list', async () => {
    global.fetch = jest.fn((url, options) => ok(options ? { id: 7, baked_good_id: 1, quantity: 1 } : []))
    const onCartChange = jest.fn()
    renderMenu({ id: 3 }, onCartChange)

    const button = await screen.findByRole('button', { name: 'Add Cake to cart' })
    await screen.findByText('Cake')
    userEvent.click(button)

    expect(await screen.findByRole('group', { name: 'Cake in your cart' })).toHaveTextContent('1')
    expect(onCartChange).toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Add Old custom to cart' })).not.toBeInTheDocument()
})

test('asks a guest to log in', async () => {
    global.fetch = jest.fn()
    renderMenu(null)

    userEvent.click(screen.getByRole('button', { name: 'Add Cake to cart' }))

    expect(await screen.findByText('Log in to add this to your cart.')).toBeInTheDocument()
    expect(global.fetch).not.toHaveBeenCalled()
})

test('has no button for the admin', () => {
    renderMenu({ id: 1, admin: true })
    expect(screen.queryByRole('button', { name: 'Add Cake to cart' })).not.toBeInTheDocument()
})
