import React, { useState, useEffect, useRef } from 'react'
import { Link, useHistory } from 'react-router-dom'
import { shrinkPhoto } from './photos'
import { CATEGORIES } from './categories'

const MAX_PRICE = 999999 // mirrors BakedGood::MAX_PRICE
const BLANK = { name: '', price: '', description: '', category: '' }

// The admin's form for a listing, for both adding and editing one. When editing,
// `saved` is the listing as it is now and only what changed gets sent, so saving a
// new price can't undo a description changed in another tab.
// After saving it opens `savedTo`, or the listing's own page if that isn't given.
function BakedGoodForm({ saved, title, submitLabel, cancelTo, savedTo, onSaved }) {
    const history = useHistory()
    const fileInput = useRef(null)
    const [start] = useState(() => saved
        ? { name: saved.name || '', price: String(saved.price ?? ''), description: saved.description || '', category: saved.category || '' }
        : BLANK)
    const [form, setForm] = useState(start)
    const [photo, setPhoto] = useState(null)
    const [preview, setPreview] = useState(null)
    const [errors, setErrors] = useState([])
    const [saving, setSaving] = useState(false)

    // Show the chosen photo, and free the preview URL when it changes.
    useEffect(() => {
        if (!photo) { setPreview(null); return }
        const url = URL.createObjectURL(photo)
        setPreview(url)
        return () => URL.revokeObjectURL(url)
    }, [photo])

    function handleChange(e) {
        setForm({ ...form, [e.target.name]: e.target.value })
    }

    function keepCurrentPhoto() {
        setPhoto(null)
        fileInput.current.value = ''
    }

    // A showcase of a custom order has no price: it isn't for sale.
    const showcase = !!saved?.showcase
    const changed = Object.keys(BLANK).filter(key => !(showcase && key === 'price'))
        .filter(key => !saved || form[key].trim() !== start[key].trim())
    const nothingToSave = !!saved && changed.length === 0 && !photo

    function handleSubmit(e) {
        e.preventDefault()
        setSaving(true)
        setErrors([])
        Promise.resolve(photo && shrinkPhoto(photo))
        .then(upload => {
            const data = new FormData()
            changed.forEach(key => data.append(key, form[key].trim()))
            if (upload) data.append('photo', upload)
            return saved
                ? fetch(`/baked_goods/${saved.id}`, { method: 'PATCH', body: data })
                : fetch('/baked_goods', { method: 'POST', body: data })
        })
        .then(r => r.json().catch(() => ({})).then(body => ({ ok: r.ok, body })))
        .then(({ ok, body }) => {
            if (!ok) throw new Error([].concat(body.errors || "Couldn't save. Please try again.").join('\n'))
            onSaved(body)
            window.scrollTo(0, 0) // before the push, as the next page may scroll itself
            history.push(savedTo || `/made-it/${body.id}`)
        })
        .catch(err => {
            // A TypeError means the request never got through.
            const message = err instanceof TypeError ? "Couldn't save. Please try again." : err.message
            setErrors(message.split('\n'))
            setSaving(false)
        })
    }

    const picture = preview || saved?.image

    return (
        <div className='cart checkout add-baked-good'>
            <h2 id='food-title'>{title}</h2>
            <form className='checkout-form' onSubmit={handleSubmit}>
                <label className='add-baked-good-photo'>
                    Photo
                    {picture
                        ? <img src={picture} alt={form.name || 'New baked good'} />
                        : <span className='add-baked-good-photo-empty'>Choose a photo from your device</span>}
                    {saved && !photo && <span className='checkout-optional'>Choose a file to replace this photo.</span>}
                    <input ref={fileInput} type='file' accept='image/*' required={!saved}
                        onChange={e => setPhoto(e.target.files[0] || null)} />
                </label>
                {saved && photo && (
                    <button type='button' className='order-action-link' onClick={keepCurrentPhoto} disabled={saving}>
                        Keep the current photo instead
                    </button>
                )}
                <label>
                    Name
                    <input name='name' value={form.name} onChange={handleChange} maxLength={100} required />
                </label>
                <label>
                    Category
                    <select name='category' value={form.category} onChange={handleChange} required>
                        <option value='' disabled>Choose a category</option>
                        {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                </label>
                {showcase ? (
                    <p className='checkout-optional listing-price-note'>
                        This is a showcase of a custom order, so it has no price. Customers see an "Ask Rachel for one like this" button instead.
                    </p>
                ) : (
                <label>
                    Price
                    <span className='add-baked-good-price'>
                        $<input type='number' name='price' min='1' max={MAX_PRICE} step='1' inputMode='numeric'
                            value={form.price} onChange={handleChange} required />
                    </span>
                </label>
                )}
                {saved && changed.includes('price') && (
                    <p className='checkout-optional listing-price-note'>
                        Carts will show the new price. Orders already placed and checkouts already at payment keep the old one.
                    </p>
                )}
                <label>
                    Description
                    <textarea name='description' rows='6' value={form.description} onChange={handleChange} required />
                </label>
                {errors.length > 0 && (
                    <ul className='checkout-errors' role='alert'>
                        {errors.map(err => <li key={err}>{err}</li>)}
                    </ul>
                )}
                <button type='submit' className='cart-checkout' disabled={saving || nothingToSave}>
                    {saving ? 'Saving...' : submitLabel}
                </button>
                <Link to={cancelTo}>Cancel</Link>
            </form>
        </div>
    )
}

export default BakedGoodForm
