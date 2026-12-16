import React, { useState, useEffect } from 'react'
import { Link, useHistory } from 'react-router-dom'

const MAX_SIDE = 1600 // px; plenty for the menu, and keeps photos small in the database

// Phone photos are often several MB. Scale big ones down and re-save as JPEG
// before uploading. Returns the original file when it's already small, is a GIF
// (would lose animation) or can't be read by the browser (the server then explains why).
function shrinkPhoto(file) {
    if (file.type === 'image/gif') return Promise.resolve(file)
    return new Promise(resolve => {
        const url = URL.createObjectURL(file)
        const img = new Image()
        img.onload = () => {
            URL.revokeObjectURL(url)
            const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
            const canvas = document.createElement('canvas')
            canvas.width = Math.round(img.naturalWidth * scale)
            canvas.height = Math.round(img.naturalHeight * scale)
            const ctx = canvas.getContext('2d')
            ctx.fillStyle = 'white' // transparent PNGs would otherwise turn black as JPEG
            ctx.fillRect(0, 0, canvas.width, canvas.height)
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
            canvas.toBlob(blob => {
                if (!blob || blob.size >= file.size) return resolve(file)
                const name = file.name.replace(/\.[^.]*$/, '') + '.jpg'
                resolve(new File([blob], name, { type: 'image/jpeg' }))
            }, 'image/jpeg', 0.85)
        }
        img.onerror = () => { URL.revokeObjectURL(url); resolve(file) }
        img.src = url
    })
}

// Admin form for putting a new baked good on the menu: photo, name, price, description.
function AddBakedGood({ onAdded }) {
    const history = useHistory()
    const [form, setForm] = useState({ name: '', price: '', description: '' })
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

    function handleSubmit(e) {
        e.preventDefault()
        setSaving(true)
        setErrors([])
        Promise.resolve(photo && shrinkPhoto(photo))
        .then(upload => {
            const data = new FormData()
            data.append('name', form.name.trim())
            data.append('price', form.price)
            data.append('description', form.description.trim())
            if (upload) data.append('photo', upload)
            return fetch('/baked_goods', { method: 'POST', body: data })
        })
        .then(r => r.json().then(body => ({ ok: r.ok, body })))
        .then(({ ok, body }) => {
            if (!ok) throw new Error([].concat(body.errors || "Couldn't save. Please try again.").join('\n'))
            onAdded(body)
            history.push(`/made-it/${body.id}`)
        })
        .catch(err => {
            setErrors((err.message || "Couldn't save. Please try again.").split('\n'))
            setSaving(false)
        })
    }

    return (
        <div className='cart checkout add-baked-good'>
            <h2 id='food-title'>Add a Baked Good</h2>
            <form className='checkout-form' onSubmit={handleSubmit}>
                <label className='add-baked-good-photo'>
                    Photo
                    {preview
                        ? <img src={preview} alt={form.name || 'New baked good'} />
                        : <span className='add-baked-good-photo-empty'>Choose a photo from your device</span>}
                    <input type='file' accept='image/*' required onChange={e => setPhoto(e.target.files[0] || null)} />
                </label>
                <label>
                    Name
                    <input name='name' value={form.name} onChange={handleChange} maxLength={100} required />
                </label>
                <label>
                    Price
                    <span className='add-baked-good-price'>
                        $<input type='number' name='price' min='1' step='1' inputMode='numeric'
                            value={form.price} onChange={handleChange} required />
                    </span>
                </label>
                <label>
                    Description
                    <textarea name='description' rows='6' value={form.description} onChange={handleChange} required />
                </label>
                {errors.length > 0 && (
                    <ul className='checkout-errors'>
                        {errors.map(err => <li key={err}>{err}</li>)}
                    </ul>
                )}
                <button type='submit' className='cart-checkout' disabled={saving}>
                    {saving ? 'Saving...' : 'Add to menu'}
                </button>
                <Link to='/made-it'>Cancel</Link>
            </form>
        </div>
    )
}

export default AddBakedGood
