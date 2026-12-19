import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Checkout from './Checkout'
import { LoginPromptProvider } from './LoginPrompt'
import { formatPhone } from './orderRules'

const cart = [{ id: 1, baked_good_id: 1, name: 'Cookie', price: 5, quantity: 2, image: '/image/Cookie.jpeg' }]

beforeEach(() => {
    global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(cart) }))
})

// What the browser does on a keystroke: change the text, put the cursor after the
// edit, then fire input. (userEvent.type moves the cursor itself afterwards.)
function browserEdit(input, value, caret) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value)
    input.setSelectionRange(caret, caret)
    fireEvent.input(input)
}

async function phoneField() {
    render(<MemoryRouter><Checkout user={{ id: 1, name: 'Pat' }} /></MemoryRouter>)
    return screen.findByPlaceholderText('(555) 123-4567')
}

describe('formatPhone', () => {
    test.each([
        ['', ''],
        ['5', '(5'],
        ['555', '(555'],
        ['5551', '(555) 1'],
        ['555123', '(555) 123'],
        ['5551234', '(555) 123-4'],
        ['5551234567', '(555) 123-4567'],
        ['555123456789', '(555) 123-4567'],
        ['+1 (555) 123-4567', '(555) 123-4567'],
        ['1-555-123-4567', '(555) 123-4567'],
        ['555.123.4567', '(555) 123-4567'],
        ['(555) ', '(555'],
        ['(555) 123-', '(555) 123'],
        ['abc', ''],
    ])('%j becomes %j', (typed, formatted) => {
        expect(formatPhone(typed)).toBe(formatted)
    })
})

describe('the checkout phone field', () => {
    test('formats the number as it is typed', async () => {
        const input = await phoneField()
        userEvent.type(input, '555')
        expect(input).toHaveValue('(555')
        userEvent.type(input, '1234')
        expect(input).toHaveValue('(555) 123-4')
        userEvent.type(input, '5678')
        expect(input).toHaveValue('(555) 123-4567')
    })

    test('backspace removes digits, not just the separators', async () => {
        const input = await phoneField()
        userEvent.type(input, '5551234')
        userEvent.type(input, '{backspace}')
        expect(input).toHaveValue('(555) 123')
        userEvent.type(input, '{backspace}{backspace}{backspace}')
        expect(input).toHaveValue('(555')
        userEvent.type(input, '{backspace}{backspace}{backspace}')
        expect(input).toHaveValue('')
    })

    test('keeps the cursor in place when editing the middle', async () => {
        const input = await phoneField()
        userEvent.type(input, '5551234567')
        // Delete the third 5, leaving the cursor after "(55".
        browserEdit(input, '(55) 123-4567', 3)
        expect(input).toHaveValue('(551) 234-567')
        expect(input.selectionStart).toBe(3)
        // Type it back in at the same spot.
        browserEdit(input, '(5551) 234-567', 4)
        expect(input).toHaveValue('(555) 123-4567')
        expect(input.selectionStart).toBe(4)
    })

    test('formats a pasted number', async () => {
        const input = await phoneField()
        userEvent.paste(input, '+1 555.123.4567')
        expect(input).toHaveValue('(555) 123-4567')
    })
})

describe('the delivery address', () => {
    test('is asked for in parts and sent that way', async () => {
        await phoneField()
        userEvent.click(screen.getByLabelText(/Delivery/))
        userEvent.type(screen.getByLabelText('Email'), 'pat@example.com')
        userEvent.type(screen.getByPlaceholderText('(555) 123-4567'), '5552345678')
        userEvent.type(screen.getByLabelText('Street address'), '123 Main St')
        userEvent.type(screen.getByLabelText(/Apt, suite or unit/), 'Apt 4')
        userEvent.type(screen.getByLabelText('City'), 'Chicago')
        userEvent.selectOptions(screen.getByLabelText('State'), 'IL')
        userEvent.type(screen.getByLabelText('ZIP code'), '60601')

        global.fetch.mockImplementationOnce(() => Promise.resolve({ ok: false, json: () => Promise.resolve({ errors: ['stop here'] }) }))
        userEvent.click(screen.getByRole('button', { name: /pay|place|checkout|continue/i }))
        await screen.findByText('stop here')

        const [url, request] = global.fetch.mock.calls[global.fetch.mock.calls.length - 1]
        expect(url).toBe('/orders')
        expect(JSON.parse(request.body)).toMatchObject({
            fulfillment: 'delivery', address_line1: '123 Main St', address_line2: 'Apt 4',
            city: 'Chicago', state: 'IL', zip: '60601', phone: '(555) 234-5678',
        })
    })

    test("isn't shown for pickup", async () => {
        await phoneField()
        expect(screen.queryByLabelText('Street address')).not.toBeInTheDocument()
    })
})

describe('a session that ended', () => {
    test('asks them to log in again and keeps the form', async () => {
        render(
            <MemoryRouter>
                <LoginPromptProvider setUser={() => {}}><Checkout user={{ id: 1, name: 'Pat' }} /></LoginPromptProvider>
            </MemoryRouter>
        )
        userEvent.type(await screen.findByLabelText('Email'), 'pat@example.com')
        fireEvent.change(screen.getByLabelText('Pickup date'), { target: { value: '2099-01-01' } })

        global.fetch.mockImplementationOnce(() => Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve({ errors: 'Not authorized' }) }))
        userEvent.click(screen.getByRole('button', { name: /continue to payment/i }))

        expect(await screen.findByText('Log in to continue to payment.')).toBeInTheDocument()
        expect(screen.getByDisplayValue('pat@example.com')).toBeInTheDocument()
    })
})

describe('someone who has ordered before', () => {
    const last = {
        email: 'pat@example.com', phone: '(555) 234-5678',
        address_line1: '123 Main St', address_line2: null, city: 'Chicago', state: 'IL', zip: '60601',
    }
    const respond = data => Promise.resolve({ ok: true, json: () => Promise.resolve(data) })
    let answer

    beforeEach(() => {
        global.fetch = jest.fn(url => url === '/orders/contact_details'
            ? new Promise(resolve => { answer = () => resolve(respond(last)) })
            : respond(cart))
    })

    test('finds their email, phone and address filled in', async () => {
        await phoneField()
        answer()
        expect(await screen.findByDisplayValue('pat@example.com')).toBeInTheDocument()
        expect(screen.getByPlaceholderText('(555) 123-4567')).toHaveValue('(555) 234-5678')
        userEvent.click(screen.getByLabelText(/Delivery/))
        expect(screen.getByLabelText('Street address')).toHaveValue('123 Main St')
        expect(screen.getByLabelText('City')).toHaveValue('Chicago')
        expect(screen.getByLabelText('State')).toHaveValue('IL')
        expect(screen.getByLabelText('ZIP code')).toHaveValue('60601')
    })

    test('keeps anything they typed first', async () => {
        await phoneField()
        userEvent.type(screen.getByLabelText('Email'), 'new@example.com')
        answer()
        expect(await screen.findByDisplayValue('(555) 234-5678')).toBeInTheDocument()
        expect(screen.getByLabelText('Email')).toHaveValue('new@example.com')
    })
})
