import React from 'react'

// Mirrors Order::US_STATES.
export const US_STATES = [
    ['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'], ['CA', 'California'],
    ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'], ['DC', 'District of Columbia'],
    ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'], ['ID', 'Idaho'], ['IL', 'Illinois'],
    ['IN', 'Indiana'], ['IA', 'Iowa'], ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'],
    ['ME', 'Maine'], ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'],
    ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'], ['NV', 'Nevada'],
    ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'], ['NY', 'New York'],
    ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'], ['OK', 'Oklahoma'], ['OR', 'Oregon'],
    ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'], ['SD', 'South Dakota'],
    ['TN', 'Tennessee'], ['TX', 'Texas'], ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'],
    ['WA', 'Washington'], ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming'],
]

export const ADDRESS_PARTS = ['address_line1', 'address_line2', 'city', 'state', 'zip']

// The parts of an address, from an order or a blank one.
export function addressFrom(source = {}) {
    return Object.fromEntries(ADDRESS_PARTS.map(part => [part, source[part] || '']))
}

// Street, city, state and ZIP filled in, with a ZIP the server will take.
export function isAddressComplete(address) {
    return ['address_line1', 'city', 'state', 'zip'].every(part => address[part].trim())
        && ZIP_PATTERN.test(address.zip.trim())
}

const ZIP_PATTERN = /^\d{5}(-?\d{4})?$/

// Street, apartment, then city, state and ZIP on one row. `onChange(part, value)`.
function AddressFields({ address, onChange, autoFocus }) {
    const change = e => onChange(e.target.name, e.target.value)
    return (
        <div className='address-fields'>
            <label className='address-street'>
                Street address
                <input name='address_line1' value={address.address_line1} onChange={change}
                    autoComplete='address-line1' required autoFocus={autoFocus} />
            </label>
            <label className='address-street'>
                <span>Apt, suite or unit <span className='checkout-optional'>(optional)</span></span>
                <input name='address_line2' value={address.address_line2} onChange={change} autoComplete='address-line2' />
            </label>
            <label className='address-city'>
                City
                <input name='city' value={address.city} onChange={change} autoComplete='address-level2' required />
            </label>
            <label className='address-state'>
                State
                <select name='state' value={address.state} onChange={change} autoComplete='address-level1' required>
                    <option value='' disabled>Choose</option>
                    {US_STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                </select>
            </label>
            <label className='address-zip'>
                ZIP code
                <input name='zip' value={address.zip} onChange={change} autoComplete='postal-code' required
                    inputMode='numeric' maxLength={10} pattern='\d{5}(-?\d{4})?' title='5 digits, like 60601' />
            </label>
        </div>
    )
}

export default AddressFields
