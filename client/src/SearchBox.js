import React, { useState } from 'react'
import { useHistory } from 'react-router-dom'
import { searchPath } from './search'

// The search box in the header. Opens the results page for what was typed.
function SearchBox() {
    const history = useHistory()
    const [query, setQuery] = useState('')

    function handleSubmit(e) {
        e.preventDefault()
        if (!query.trim()) return
        window.scrollTo(0, 0)
        history.push(searchPath(query))
        setQuery('')
    }

    return (
        <form className='site-search' role='search' onSubmit={handleSubmit}>
            <input type='search' value={query} onChange={e => setQuery(e.target.value)}
                placeholder='Search' aria-label='Search baked goods and posts' />
            <button type='submit' aria-label='Search'>
                <svg viewBox='0 0 24 24' width='20' height='20' fill='none' stroke='currentColor' strokeWidth='2.5'
                    strokeLinecap='round' aria-hidden='true'>
                    <circle cx='10.5' cy='10.5' r='6.5' />
                    <path d='M15.5 15.5L21 21' />
                </svg>
            </button>
        </form>
    )
}

export default SearchBox
