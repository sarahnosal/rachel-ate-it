import { useEffect, useState } from 'react'
import { useRequireLogin } from './LoginPrompt'

// The behavior of the popups for editing posts and writing replies.
// `saved` holds the fields as they are now (blank for a new reply); `noun` is for error messages.
function useEditor({ url, method = 'PATCH', saved, noun, onUpdate }) {
    const requireLogin = useRequireLogin()
    const [isEditing, setIsEditing] = useState(false)
    const [formData, setFormData] = useState(saved)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState("")

    // Start from what's saved each time, so closing discards any changes.
    function open() {
        setFormData(saved)
        setError("")
        setIsEditing(true)
    }

    function close() {
        setIsEditing(false)
    }

    // Escape closes the popup, like the order popups.
    useEffect(() => {
        if (!isEditing) return
        function onKey(e) {
            if (e.key === 'Escape' && !saving) setIsEditing(false)
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
    }, [isEditing, saving])

    function handleChange(e) {
        const key = e.target.name
        const value = e.target.value
        setFormData({...formData, [key]: value})
    }

    function save(e) {
        e.preventDefault()
        setSaving(true)
        setError("")
        fetch(url, {
            method,
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(formData)
        })
        .then((r) => r.json().then((data) => {
            if (r.status === 401) {
                requireLogin(`Log in to save your ${noun}.`)
            } else if (r.ok) {
                onUpdate(data)
                close()
            } else {
                setError([].concat(data.errors || `Couldn't save your ${noun}.`).join(", "))
            }
        }))
        .catch(() => setError(`Couldn't save your ${noun}. Please try again.`))
        .finally(() => setSaving(false))
    }

    return { isEditing, formData, saving, error, open, close, handleChange, save }
}

export default useEditor
