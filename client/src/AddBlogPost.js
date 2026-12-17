import React, { useState, useEffect } from 'react'
import { Link, useHistory } from 'react-router-dom'
import { shrinkPhoto } from './photos'

// Admin form for publishing a new post: photo, name, restaurant, description, post.
function AddBlogPost({ onAdded }) {
    const history = useHistory()
    const [form, setForm] = useState({ name: '', restaurant: '', description: '', post: '' })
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
            Object.entries(form).forEach(([field, value]) => data.append(field, value.trim()))
            if (upload) data.append('photo', upload)
            return fetch('/blogs', { method: 'POST', body: data })
        })
        .then(r => r.json().then(body => ({ ok: r.ok, body })))
        .then(({ ok, body }) => {
            if (!ok) throw new Error([].concat(body.errors || "Couldn't save. Please try again.").join('\n'))
            onAdded(body)
            history.push(`/ate-it/${body.id}`)
            window.scrollTo(0, 0) // this form is long, and the new page would open scrolled down
        })
        .catch(err => {
            setErrors((err.message || "Couldn't save. Please try again.").split('\n'))
            setSaving(false)
        })
    }

    return (
        <div className='cart checkout add-baked-good'>
            <h2 id='food-title'>Add a New Post</h2>
            <form className='checkout-form' onSubmit={handleSubmit}>
                <label className='add-baked-good-photo'>
                    Photo
                    {preview
                        ? <img src={preview} alt={form.name || 'New post'} />
                        : <span className='add-baked-good-photo-empty'>Choose a photo from your device</span>}
                    <input type='file' accept='image/*' required onChange={e => setPhoto(e.target.files[0] || null)} />
                </label>
                <label>
                    Name
                    <input name='name' value={form.name} onChange={handleChange} maxLength={100} required />
                </label>
                <label>
                    Restaurant
                    <input name='restaurant' value={form.restaurant} onChange={handleChange} maxLength={100} required />
                </label>
                <label>
                    Short description (shown on the Rachel Ate It page)
                    <textarea name='description' rows='3' value={form.description} onChange={handleChange} required />
                </label>
                <label>
                    Full post
                    <textarea name='post' rows='10' value={form.post} onChange={handleChange} required />
                </label>
                {errors.length > 0 && (
                    <ul className='checkout-errors'>
                        {errors.map(err => <li key={err}>{err}</li>)}
                    </ul>
                )}
                <button type='submit' className='cart-checkout' disabled={saving}>
                    {saving ? 'Saving...' : 'Publish post'}
                </button>
                <Link to='/ate-it'>Cancel</Link>
            </form>
        </div>
    )
}

export default AddBlogPost
