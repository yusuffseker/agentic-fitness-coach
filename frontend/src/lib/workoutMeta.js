export const MUSCLE_GROUP_OPTIONS = [
  { value: 'chest', label: 'Göğüs' },
  { value: 'back', label: 'Sırt' },
  { value: 'shoulders', label: 'Omuz' },
  { value: 'legs', label: 'Bacak' },
  { value: 'arms', label: 'Kol' },
  { value: 'core', label: 'Karın' },
]

export const MUSCLE_GROUP_LABELS = Object.fromEntries(
  MUSCLE_GROUP_OPTIONS.map((option) => [option.value, option.label]),
)

export const EQUIPMENT_OPTIONS = [
  { value: 'barbell', label: 'Barbell' },
  { value: 'dumbbell', label: 'Dambıl' },
  { value: 'machine', label: 'Makine' },
  { value: 'cable', label: 'Kablo' },
  { value: 'bodyweight', label: 'Vücut Ağırlığı' },
]

export const EQUIPMENT_LABELS = Object.fromEntries(
  EQUIPMENT_OPTIONS.map((option) => [option.value, option.label]),
)

export function formatMuscleGroup(value) {
  if (!value) return '—'
  return MUSCLE_GROUP_LABELS[value] || value
}

export function formatEquipment(value) {
  if (!value) return ''
  return EQUIPMENT_LABELS[value] || value
}
