import React, { useState, useEffect } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import BakedGoodForm from './BakedGoodForm'

// Admin form for changing a listing. Loads it fresh, rather than trusting the menu loaded at login.
function EditBakedGood({ onUpdated }) {
    const { id } = useParams()
    // Saving or cancelling goes back to where editing started: this item's spot on the menu, or its own page.
    const backTo = useLocation().state?.fromMenu
        ? { pathname: '/made-it', state: { scrollToId: id } }
        : `/made-it/${id}`
    const [listing, setListing] = useState(null)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        window.scrollTo(0, 0)
        let current = true
        setListing(null)
        setFailed(false)
        fetch(`/baked_goods/${id}`)
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(data => { if (current) setListing(data) })
        .catch(() => { if (current) setFailed(true) })
        return () => { current = false }
    }, [id])

    if (!listing) {
        return (
            <div className='cart checkout add-baked-good'>
                <h2 id='food-title'>Edit Listing</h2>
                <p>{failed ? "Couldn't load this listing. " : 'Loading...'}
                    {failed && <Link to='/made-it'>Back to the menu</Link>}</p>
            </div>
        )
    }

    return <BakedGoodForm key={listing.id} saved={listing} title='Edit Listing' submitLabel='Save changes'
        cancelTo={backTo} savedTo={backTo} onSaved={onUpdated} />
}

export default EditBakedGood
