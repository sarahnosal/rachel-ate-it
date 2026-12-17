import React, { useState, useEffect, useRef } from 'react'
import { CATEGORIES } from './categories'

// A Filter button that opens a list of category checkboxes. `selected` is the list of
// checked category values; none checked means everything shows.
function CategoryFilter({ selected, onChange }) {
    const [open, setOpen] = useState(false)
    const wrapper = useRef(null)
    const button = useRef(null)

    // Close on a click outside the panel, or on Escape (handing focus back to the button).
    useEffect(() => {
        if (!open) return
        function onClick(e) {
            if (!wrapper.current.contains(e.target)) setOpen(false)
        }
        function onKey(e) {
            if (e.key !== 'Escape') return
            setOpen(false)
            button.current.focus()
        }
        document.addEventListener('mousedown', onClick)
        document.addEventListener('keydown', onKey)
        return () => {
            document.removeEventListener('mousedown', onClick)
            document.removeEventListener('keydown', onKey)
        }
    }, [open])

    function toggle(value) {
        onChange(selected.includes(value)
            ? selected.filter(v => v !== value)
            : CATEGORIES.map(c => c.value).filter(v => v === value || selected.includes(v)))
    }

    return (
        <div className='category-filter' ref={wrapper}>
            <button type='button' ref={button} className='cart-checkout category-filter-button'
                aria-expanded={open} aria-controls='category-filter-panel' onClick={() => setOpen(!open)}>
                Filter{selected.length > 0 && ` (${selected.length})`}
            </button>
            {open && (
                <fieldset id='category-filter-panel' className='category-filter-panel'>
                    <legend>Show only</legend>
                    {CATEGORIES.map(c => (
                        <label key={c.value}>
                            <input type='checkbox' checked={selected.includes(c.value)} onChange={() => toggle(c.value)} />
                            {c.label}
                        </label>
                    ))}
                    <button type='button' className='order-action-link' onClick={() => onChange([])}
                        disabled={selected.length === 0}>
                        Clear filters
                    </button>
                </fieldset>
            )}
        </div>
    )
}

export default CategoryFilter
