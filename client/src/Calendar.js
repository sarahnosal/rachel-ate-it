import React, { useState } from 'react'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// Dates are passed around as "YYYY-MM-DD" strings, matching the API.
function toKey(year, month, day) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function parseKey(key) {
    const [y, m, d] = key.split('-').map(Number)
    return { year: y, month: m - 1, day: d }
}

// A month-at-a-time calendar. Days before `min` can't be picked;
// `highlight` marks a date (e.g. the current pickup date) for reference.
function Calendar({ value, onChange, min, highlight }) {
    const start = parseKey(value || min)
    const [view, setView] = useState({ year: start.year, month: start.month })

    const minView = parseKey(min)
    const atMinMonth = view.year === minView.year && view.month === minView.month

    function shiftMonth(delta) {
        setView(({ year, month }) => {
            const d = new Date(year, month + delta, 1)
            return { year: d.getFullYear(), month: d.getMonth() }
        })
    }

    const firstWeekday = new Date(view.year, view.month, 1).getDay()
    const daysInMonth = new Date(view.year, view.month + 1, 0).getDate()
    const cells = [
        ...Array(firstWeekday).fill(null),
        ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ]

    const monthLabel = new Date(view.year, view.month, 1)
        .toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

    return (
        <div className='calendar'>
            <div className='calendar-header'>
                <button type='button' onClick={() => shiftMonth(-1)} disabled={atMinMonth} aria-label='Previous month'>‹</button>
                <span className='calendar-month'>{monthLabel}</span>
                <button type='button' onClick={() => shiftMonth(1)} aria-label='Next month'>›</button>
            </div>
            <div className='calendar-grid' role='grid'>
                {WEEKDAYS.map(d => <span key={d} className='calendar-weekday'>{d}</span>)}
                {cells.map((day, i) => {
                    if (day === null) return <span key={`blank-${i}`} />
                    const key = toKey(view.year, view.month, day)
                    const classes = ['calendar-day']
                    if (key === value) classes.push('calendar-day-selected')
                    if (key === highlight) classes.push('calendar-day-highlight')
                    if (key === min) classes.push('calendar-day-today')
                    return (
                        <button key={key} type='button' className={classes.join(' ')}
                            disabled={key < min}
                            aria-pressed={key === value}
                            aria-label={new Date(view.year, view.month, day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
                            onClick={() => onChange(key)}>
                            {day}
                        </button>
                    )
                })}
            </div>
        </div>
    )
}

export default Calendar
