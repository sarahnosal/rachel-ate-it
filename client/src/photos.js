const MAX_SIDE = 1600 // px; plenty for the menu, and keeps photos small in the database

// Phone photos are often several MB. Scale big ones down and re-save as JPEG
// before uploading. Returns the original file when it's already small, is a GIF
// (would lose animation) or can't be read by the browser (the server then explains why).
export function shrinkPhoto(file) {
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
