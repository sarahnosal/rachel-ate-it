import React from 'react'
import { Link, useHistory, useLocation } from 'react-router-dom'
import { categoryLabel } from './categories'
import { matchesAll, searchWords } from './search'

// The /search page: baked goods and posts matching ?q=, updated as you type.
function SearchResults({ bakedGoods, blogs }) {
    const history = useHistory()
    const location = useLocation()
    const query = new URLSearchParams(location.search).get('q') || ''
    const words = searchWords(query)

    const goods = bakedGoods.filter(g =>
        matchesAll(words, [g.name, g.description, categoryLabel(g.category)]))
    const posts = blogs.filter(b =>
        matchesAll(words, [b.name, b.restaurant, b.description, b.post]))

    // Kept exactly as typed, spaces too, so the next word can be typed. Replace, not
    // push, so Back leaves the page instead of undoing one letter at a time.
    function handleChange(e) {
        const value = e.target.value
        history.replace(value ? `/search?q=${encodeURIComponent(value)}` : '/search')
    }

    return (
        <div className='search-page'>
            <h2 id='food-title'>Search</h2>
            <form className='site-search search-page-form' role='search' onSubmit={e => e.preventDefault()}>
                <input type='search' value={query} onChange={handleChange}
                    placeholder='Search baked goods and posts' aria-label='Search baked goods and posts' />
            </form>

            {words.length === 0 ? (
                <p className='search-message'>Type a name, an ingredient, a restaurant or a category.</p>
            ) : goods.length + posts.length === 0 ? (
                <p className='search-message' role='status'>Nothing matches “{query.trim()}”.</p>
            ) : (
                <>
                    <p className='search-message' role='status'>
                        {goods.length + posts.length} {goods.length + posts.length === 1 ? 'result' : 'results'} for “{query.trim()}”
                    </p>
                    {goods.length > 0 && (
                        <ResultSection title='Rachel Made It' items={goods} basePath='/made-it'
                            detail={g => [categoryLabel(g.category), g.showcase ? 'Custom creation' : `$${g.price}`].filter(Boolean).join(' · ')} />
                    )}
                    {posts.length > 0 && (
                        <ResultSection title='Rachel Ate It' items={posts} basePath='/ate-it'
                            detail={b => b.restaurant} />
                    )}
                </>
            )}
        </div>
    )
}

function ResultSection({ title, items, basePath, detail }) {
    return (
        <section className='search-section'>
            <h3>{title} ({items.length})</h3>
            <ul className='search-results'>
                {items.map(item => (
                    <li key={item.id}>
                        <Link to={`${basePath}/${item.id}`} className='search-result' onClick={() => window.scrollTo(0, 0)}>
                            <img src={item.image} alt='' />
                            <span className='search-result-text'>
                                <span className='search-result-name'>{item.name}</span>
                                <span className='search-result-detail'>{detail(item)}</span>
                                <span className='search-result-description'>{item.description}</span>
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    )
}

export default SearchResults
