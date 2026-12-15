export const GOAL_OPTIONS = [
  { value: 'fat_loss', label: 'Yağ Yakımı' },
  { value: 'muscle_gain', label: 'Kas Kazanımı' },
  { value: 'recomposition', label: 'Vücut Rekompozisyonu' },
  { value: 'maintenance', label: 'Kilo Koruma' },
]

export const GOAL_LABELS = Object.fromEntries(
  GOAL_OPTIONS.map((option) => [option.value, option.label]),
)
