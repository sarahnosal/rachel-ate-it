import React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Header from './Header'

const renderHeader = newOrders => render(
    <MemoryRouter>
        <Header user={{ id: 1, name: 'Rachel', admin: true }} setUser={() => {}} cartCount={0} unreadMessages={0} newOrders={newOrders} />
    </MemoryRouter>
)

test('shows the number of new orders on the Account link', () => {
    renderHeader(3)
    expect(screen.getByRole('link', { name: 'Account (3 new orders)' })).toHaveTextContent('3')
})

test('shows no number when there are none', () => {
    renderHeader(0)
    expect(screen.getByRole('link', { name: 'Account' })).toHaveTextContent(/^Account$/)
})

test('shows a dot on the Account link when an order changed status', () => {
    render(
        <MemoryRouter>
            <Header user={{ id: 2, name: 'Pat' }} setUser={() => {}} cartCount={0} unreadMessages={0} orderUpdated />
        </MemoryRouter>
    )
    expect(screen.getByRole('link', { name: 'Account (order status updated)' })).toHaveTextContent(/^Account$/)
})

test('opens a menu from the name, which carries the notification', () => {
    renderHeader(2)
    const toggle = screen.getByRole('button', { name: 'Rachel, account menu (2 new orders)' })
    expect(toggle).toHaveTextContent('2')
    expect(screen.queryByRole('link', { name: 'My account' })).not.toBeInTheDocument()

    userEvent.click(toggle)
    expect(screen.getByRole('link', { name: 'My account' })).toHaveAttribute('href', '/account')

    userEvent.click(document.body)
    expect(screen.queryByRole('link', { name: 'My account' })).not.toBeInTheDocument()
})

test('logs out from the name menu', () => {
    const setUser = jest.fn()
    global.fetch = jest.fn()
    render(
        <MemoryRouter>
            <Header user={{ id: 2, name: 'Pat' }} setUser={setUser} cartCount={0} unreadMessages={0} />
        </MemoryRouter>
    )
    userEvent.click(screen.getByRole('button', { name: 'Pat, account menu' }))
    userEvent.click(screen.getByRole('link', { name: 'Log out' }))
    expect(setUser).toHaveBeenCalledWith(null)
    expect(global.fetch).toHaveBeenCalledWith('/logout', { method: 'DELETE' })
})
