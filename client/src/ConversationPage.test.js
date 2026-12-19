import React from 'react'
import { render, screen, act } from '@testing-library/react'
import { MemoryRouter, Route } from 'react-router-dom'
import ConversationPage from './ConversationPage'

const conversation = { id: 1, subject: 'Wedding cake', customer_name: 'Pat', messages: [] }
const loads = () => Promise.resolve({ ok: true, json: () => Promise.resolve(conversation) })
const fails = () => Promise.resolve({ ok: false, status: 500 })
const onRead = () => {}

const renderPage = () => render(
    <MemoryRouter initialEntries={['/messages/1']}>
        <Route path='/messages/:id'>
            <ConversationPage user={{ id: 2 }} onRead={onRead} bakedGoods={[]} onCartChange={() => {}} />
        </Route>
    </MemoryRouter>
)

// Runs the page's 30-second refresh on demand. Other timers are left alone.
let refresh
beforeEach(() => {
    const realSetInterval = window.setInterval
    jest.spyOn(window, 'setInterval').mockImplementation((callback, ms, ...args) => {
        if (ms !== 30000) return realSetInterval(callback, ms, ...args)
        refresh = callback
        return 0
    })
})
afterEach(() => window.setInterval.mockRestore())

test('keeps the thread on screen when a refresh fails', async () => {
    global.fetch = jest.fn(loads)
    renderPage()
    await screen.findByText('Wedding cake')

    global.fetch.mockImplementationOnce(fails)
    await act(async () => { refresh() })

    expect(global.fetch).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Wedding cake')).toBeInTheDocument()
})

test('recovers when the first load failed and a later one works', async () => {
    global.fetch = jest.fn(loads).mockImplementationOnce(fails)
    renderPage()
    await screen.findByRole('alert')

    await act(async () => { refresh() })

    expect(screen.getByText('Wedding cake')).toBeInTheDocument()
})
