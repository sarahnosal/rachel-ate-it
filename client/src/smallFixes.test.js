import React from 'react'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Carousel from './Carousel'
import { whenText } from './orderRules'

test('a carousel with only a few items starts on the first one', () => {
    const items = [{ id: 1, name: 'Cake', image: '/a.jpg' }, { id: 2, name: 'Pie', image: '/b.jpg' }]
    const { container } = render(<MemoryRouter><Carousel items={items} basePath='/made-it' show={4} infiniteLoop /></MemoryRouter>)

    // The slide offset is only visible in the DOM.
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    expect(container.querySelector('.carousel-content').style.transform).toBe('translateX(-0%)')
    expect(screen.getByAltText('Cake')).toBeInTheDocument()
})

test.each(['cancelled', 'shipped', 'picked_up'])('a %s delivery has no estimate', status => {
    expect(whenText({ fulfillment: 'delivery', status, created_at: '2026-12-01T12:00:00Z' })).toBe('')
})

test('a delivery still on the way has an estimate', () => {
    expect(whenText({ fulfillment: 'delivery', status: 'pending', created_at: '2026-12-01T12:00:00Z' })).toMatch(/^Estimated delivery/)
})
