// Site search, done in the browser over the menu and posts the page has already loaded.

// Lowercase, curly quotes made straight, accents dropped ("Crème" finds "creme").
function normalize(text) {
    return String(text || '')
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[‘’]/g, "'")
        .toLowerCase()
}

// The words of a query, ignoring extra spaces.
export function searchWords(query) {
    return normalize(query).split(/\s+/).filter(Boolean)
}

// True when every word appears somewhere in the fields, in any order.
export function matchesAll(words, fields) {
    if (words.length === 0) return false
    const haystack = normalize(fields.join(' '))
    return words.every(word => haystack.includes(word))
}

// Where a query goes: /search?q=...
export function searchPath(query) {
    const q = query.trim()
    return q ? `/search?q=${encodeURIComponent(q)}` : '/search'
}
