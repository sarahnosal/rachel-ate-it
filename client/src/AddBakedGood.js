import React from 'react'
import BakedGoodForm from './BakedGoodForm'

// Admin form for putting a new baked good on the menu: photo, name, price, description.
function AddBakedGood({ onAdded }) {
    return <BakedGoodForm title='Add a Baked Good' submitLabel='Add to menu' cancelTo='/made-it' onSaved={onAdded} />
}

export default AddBakedGood
