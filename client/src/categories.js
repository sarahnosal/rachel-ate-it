// The menu's categories, mirroring BakedGood::CATEGORIES. `value` is what the server
// stores and filters by; `label` is what people see.
export const CATEGORIES = [
    { value: 'cake', label: 'Cake' },
    { value: 'cookies', label: 'Cookies' },
    { value: 'bars', label: 'Bars' },
    { value: 'pies_tarts', label: 'Pies & Tarts' },
    { value: 'pastries', label: 'Pastries' },
    { value: 'custards_mousses', label: 'Custards & Mousses' },
]

export function categoryLabel(value) {
    return CATEGORIES.find(c => c.value === value)?.label || ''
}
