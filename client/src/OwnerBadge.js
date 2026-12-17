import React from 'react'

// Marks what Rachel wrote. Show it only when the server says by_owner, never based on a name.
// It goes at the top of the card: beside the name, a user called "Rachel ★ Owner" looked the same.
function OwnerBadge() {
    return (
        <span className='owner-badge' title='Posted by the owner of Rachel Ate It'>
            <span aria-hidden='true'>★ </span>Owner
        </span>
    )
}

export default OwnerBadge
