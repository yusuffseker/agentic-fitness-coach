export const MEAL_TYPE_OPTIONS = [
  { value: 'breakfast', label: 'Kahvaltı' },
  { value: 'lunch', label: 'Öğle' },
  { value: 'dinner', label: 'Akşam' },
  { value: 'snack', label: 'Ara Öğün' },
]

export const MEAL_TYPE_LABELS = Object.fromEntries(
  MEAL_TYPE_OPTIONS.map((option) => [option.value, option.label]),
)

export const SERVING_MULTIPLIERS = [0.5, 1, 1.5, 2]

export function shiftIsoDate(isoDate, deltaDays) {
  const parts = String(isoDate).split('-').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2] + deltaDays)
  const year = dateObj.getFullYear()
  const month = String(dateObj.getMonth() + 1).padStart(2, '0')
  const day = String(dateObj.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function formatMacro(value) {
  const num = Number(value || 0)
  if (!Number.isFinite(num)) return '0'
  return new Intl.NumberFormat('tr-TR', {
    maximumFractionDigits: 1,
  }).format(num)
}

export function computeProgress(current, target) {
  const safeCurrent = Number(current || 0)
  const safeTarget = Number(target || 0)
  if (!Number.isFinite(safeTarget) || safeTarget <= 0) {
    return { widthPercent: 0, rawPercent: 0, isOver: false }
  }
  const rawPercent = Math.round((safeCurrent / safeTarget) * 100)
  return {
    widthPercent: Math.min(100, Math.max(0, rawPercent)),
    rawPercent,
    isOver: safeCurrent > safeTarget,
  }
}
