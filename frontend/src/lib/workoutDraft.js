export const WORKOUT_DRAFT_STORAGE_KEY = 'afc_active_workout_draft_v1'

export function getTodayIsoDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function createEmptySetRow() {
  return {
    id: `set-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    weight_kg: '',
    reps: '',
    rir: '',
  }
}

export function createEmptyDraft() {
  return {
    template_id: null,
    title: 'Antrenman',
    workout_date: getTodayIsoDate(),
    notes: '',
    exercises: [],
  }
}

export function createDraftFromTemplate(template) {
  const templateExercises = Array.isArray(template?.exercises)
    ? template.exercises
    : []

  return {
    template_id: template?.id || null,
    title: template?.name || 'Antrenman',
    workout_date: getTodayIsoDate(),
    notes: '',
    exercises: templateExercises.map((item, idx) => {
      const targetCount =
        Number.isInteger(item.target_sets) && item.target_sets > 0
          ? item.target_sets
          : 1
      const sets = Array.from({ length: targetCount }, () =>
        createEmptySetRow(),
      )

      return {
        key: `${item.exercise_id}-${idx}-${Date.now()}`,
        exercise_id: item.exercise_id,
        name: item.name || 'Hareket',
        muscle_group: item.muscle_group || '',
        equipment: item.equipment || '',
        target_sets: item.target_sets ?? null,
        target_reps: item.target_reps ?? null,
        sets,
      }
    }),
  }
}

export function loadWorkoutDraft() {
  try {
    const raw = window.localStorage.getItem(WORKOUT_DRAFT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.exercises)) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function saveWorkoutDraft(draft) {
  try {
    if (!draft) {
      window.localStorage.removeItem(WORKOUT_DRAFT_STORAGE_KEY)
      return
    }
    window.localStorage.setItem(
      WORKOUT_DRAFT_STORAGE_KEY,
      JSON.stringify(draft),
    )
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function clearWorkoutDraft() {
  try {
    window.localStorage.removeItem(WORKOUT_DRAFT_STORAGE_KEY)
  } catch {
    // Ignore storage errors gracefully
  }
}

export function formatTurkishDate(isoDate) {
  if (!isoDate) return '—'
  const parts = String(isoDate).split('-').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return String(isoDate)
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2])
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dateObj)
}

export function formatVolumeKg(value) {
  const num = Number(value || 0)
  if (!Number.isFinite(num)) return '0'
  return new Intl.NumberFormat('tr-TR', {
    maximumFractionDigits: 1,
  }).format(num)
}
