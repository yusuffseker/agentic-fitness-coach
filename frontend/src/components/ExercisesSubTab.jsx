import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import {
  EQUIPMENT_OPTIONS,
  MUSCLE_GROUP_OPTIONS,
  formatEquipment,
  formatMuscleGroup,
} from '../lib/workoutMeta'

export default function ExercisesSubTab({ onLibraryChanged }) {
  const [exercises, setExercises] = useState([])
  const [search, setSearch] = useState('')
  const [selectedMuscleGroup, setSelectedMuscleGroup] = useState('')
  const [status, setStatus] = useState('loading')
  const [errorMessage, setErrorMessage] = useState('')

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [muscleGroup, setMuscleGroup] = useState('chest')
  const [equipmentChoice, setEquipmentChoice] = useState('')
  const [customEquipment, setCustomEquipment] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [createError, setCreateError] = useState('')

  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [deleteError, setDeleteError] = useState('')

  const fetchFilteredExercises = useCallback(
    async (groupValue, searchValue, signal) => {
      setStatus('loading')
      setErrorMessage('')

      const params = new URLSearchParams()
      if (groupValue) params.set('muscle_group', groupValue)
      if (searchValue.trim()) params.set('search', searchValue.trim())

      const queryString = params.toString()
      const path = queryString
        ? `/api/exercises?${queryString}`
        : '/api/exercises'

      try {
        const data = await apiFetch(path, { signal })
        setExercises(Array.isArray(data) ? data : [])
        setStatus('ready')
      } catch (error) {
        if (error.name === 'AbortError') return
        setErrorMessage(
          'Hareket kütüphanesi yüklenemedi. Lütfen tekrar deneyin.',
        )
        setStatus('error')
      }
    },
    [],
  )

  useEffect(() => {
    const controller = new AbortController()
    const delayMs = search.trim() ? 220 : 0
    const timer = setTimeout(() => {
      fetchFilteredExercises(selectedMuscleGroup, search, controller.signal)
    }, delayMs)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [selectedMuscleGroup, search, fetchFilteredExercises])

  async function handleCreateSubmit(event) {
    event.preventDefault()
    setCreateError('')

    const cleanedName = name.trim()
    if (!cleanedName) {
      setCreateError('Lütfen bir hareket adı girin.')
      return
    }
    if (cleanedName.length > 120) {
      setCreateError('Hareket adı en fazla 120 karakter olabilir.')
      return
    }

    const finalEquipment =
      equipmentChoice === 'other'
        ? customEquipment.trim() || null
        : equipmentChoice || null

    setIsCreating(true)

    try {
      await apiFetch('/api/exercises', {
        method: 'POST',
        body: {
          name: cleanedName,
          muscle_group: muscleGroup,
          equipment: finalEquipment,
        },
      })

      setName('')
      setEquipmentChoice('')
      setCustomEquipment('')
      setIsCreateOpen(false)
      await fetchFilteredExercises(selectedMuscleGroup, search)
      if (onLibraryChanged) onLibraryChanged()
    } catch (error) {
      setCreateError(
        error.status === 422
          ? 'Hareket bilgilerini kontrol edin.'
          : 'Hareket eklenirken bir hata oluştu. Lütfen tekrar deneyin.',
      )
    } finally {
      setIsCreating(false)
    }
  }

  async function handleDelete(exerciseId) {
    setDeleteError('')
    setDeletingId(exerciseId)

    try {
      await apiFetch(`/api/exercises/${exerciseId}`, {
        method: 'DELETE',
      })
      setConfirmDeleteId(null)
      setExercises((prev) => prev.filter((item) => item.id !== exerciseId))
      if (onLibraryChanged) onLibraryChanged()
    } catch (error) {
      if (error.status === 409) {
        setDeleteError(
          'Bu hareket geçmiş antrenman setlerinde kullanıldığı için silinemiyor.',
        )
      } else if (error.status === 403) {
        setDeleteError('Sistem hareketleri veya başka kullanıcının hareketleri silinemez.')
      } else {
        setDeleteError('Hareket silinirken bir hata oluştu.')
      }
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">Hareket Kütüphanesi</h2>
          <p className="text-xs text-zinc-400">
            {status === 'ready'
              ? `${exercises.length} hareket listeleniyor`
              : 'Sistem ve özel hareketlerin'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsCreateOpen((prev) => !prev)
            setCreateError('')
          }}
          className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs px-3.5 py-2.5 transition cursor-pointer shrink-0"
        >
          {isCreateOpen ? 'Formu Kapat' : '+ Yeni Hareket Ekle'}
        </button>
      </div>

      {isCreateOpen && (
        <section className="rounded-2xl bg-zinc-900 border border-emerald-500/30 p-4">
          <h3 className="text-sm font-semibold text-white mb-3">
            Özel Hareket Ekle
          </h3>

          <form onSubmit={handleCreateSubmit} className="space-y-3" noValidate>
            <div>
              <label
                htmlFor="exercise_name"
                className="block text-xs font-medium text-zinc-300 mb-1"
              >
                Hareket Adı
              </label>
              <input
                id="exercise_name"
                type="text"
                maxLength={120}
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  setCreateError('')
                }}
                disabled={isCreating}
                placeholder="Örn. Single-Arm Cable Row"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="exercise_muscle_group"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Kas Grubu
                </label>
                <select
                  id="exercise_muscle_group"
                  value={muscleGroup}
                  onChange={(event) => setMuscleGroup(event.target.value)}
                  disabled={isCreating}
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {MUSCLE_GROUP_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="exercise_equipment"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Ekipman (opsiyonel)
                </label>
                <select
                  id="exercise_equipment"
                  value={equipmentChoice}
                  onChange={(event) => setEquipmentChoice(event.target.value)}
                  disabled={isCreating}
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">Belirtilmedi</option>
                  {EQUIPMENT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                  <option value="other">Diğer...</option>
                </select>
              </div>
            </div>

            {equipmentChoice === 'other' && (
              <div>
                <label
                  htmlFor="exercise_custom_equipment"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Ekipman Adı
                </label>
                <input
                  id="exercise_custom_equipment"
                  type="text"
                  maxLength={60}
                  value={customEquipment}
                  onChange={(event) => setCustomEquipment(event.target.value)}
                  disabled={isCreating}
                  placeholder="Örn. Kettlebell, Resistance Band"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            )}

            {createError && (
              <div
                role="alert"
                className="rounded-xl bg-red-500/10 border border-red-500/40 px-3 py-2.5 text-xs text-red-300"
              >
                {createError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsCreateOpen(false)
                  setCreateError('')
                }}
                disabled={isCreating}
                className="rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 transition cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-zinc-950 font-semibold text-xs px-4 py-2 transition cursor-pointer"
              >
                {isCreating ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="space-y-3">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Hareket adı ile ara..."
          aria-label="Hareket adı ile ara"
          className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
        />

        <div
          role="group"
          aria-label="Kas grubu filtresi"
          className="flex flex-wrap gap-1.5"
        >
          <button
            type="button"
            onClick={() => setSelectedMuscleGroup('')}
            className={`rounded-full px-3 py-1.5 text-xs font-medium border transition cursor-pointer ${
              selectedMuscleGroup === ''
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Tümü
          </button>
          {MUSCLE_GROUP_OPTIONS.map((option) => {
            const isSelected = selectedMuscleGroup === option.value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setSelectedMuscleGroup(option.value)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium border transition cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      </div>

      {deleteError && (
        <div
          role="alert"
          className="rounded-xl bg-red-500/10 border border-red-500/40 px-3.5 py-3 text-xs text-red-300 flex items-center justify-between gap-2"
        >
          <span>{deleteError}</span>
          <button
            type="button"
            onClick={() => setDeleteError('')}
            className="text-red-200 hover:text-white font-semibold cursor-pointer shrink-0"
          >
            Kapat
          </button>
        </div>
      )}

      {status === 'loading' && (
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 text-center">
          <p className="text-sm text-zinc-400">Hareketler yükleniyor...</p>
        </div>
      )}

      {status === 'error' && (
        <div className="rounded-2xl bg-zinc-900 border border-red-500/40 p-5 space-y-3">
          <p role="alert" className="text-sm text-red-300">
            {errorMessage}
          </p>
          <button
            type="button"
            onClick={() => fetchFilteredExercises(selectedMuscleGroup, search)}
            className="rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
          >
            Tekrar Dene
          </button>
        </div>
      )}

      {status === 'ready' && exercises.length === 0 && (
        <div className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-6 text-center">
          <p className="text-sm font-medium text-zinc-200">Hareket bulunamadı</p>
          <p className="mt-1 text-xs text-zinc-400">
            Filtreyi temizleyebilir veya yeni bir özel hareket ekleyebilirsin.
          </p>
        </div>
      )}

      {status === 'ready' && exercises.length > 0 && (
        <ul className="space-y-2.5">
          {exercises.map((exercise) => {
            const equipmentLabel = formatEquipment(exercise.equipment)
            const isConfirming = confirmDeleteId === exercise.id
            const isDeleting = deletingId === exercise.id

            return (
              <li
                key={exercise.id}
                className="rounded-2xl bg-zinc-900 border border-zinc-800 px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white break-words">
                      {exercise.name}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                        exercise.is_custom
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-zinc-800 border-zinc-700 text-zinc-300'
                      }`}
                    >
                      {exercise.is_custom ? 'Özel' : 'Sistem'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    {formatMuscleGroup(exercise.muscle_group)}
                    {equipmentLabel ? ` · ${equipmentLabel}` : ''}
                  </p>
                </div>

                {exercise.is_custom && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDelete(exercise.id)}
                          disabled={isDeleting}
                          className="rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 px-2.5 py-1.5 text-xs font-semibold text-red-200 transition disabled:opacity-60 cursor-pointer"
                        >
                          {isDeleting ? 'Siliniyor...' : 'Onayla'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isDeleting}
                          className="rounded-lg bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 transition cursor-pointer"
                        >
                          İptal
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError('')
                          setConfirmDeleteId(exercise.id)
                        }}
                        className="rounded-lg bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/40 px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-red-300 transition cursor-pointer"
                      >
                        Sil
                      </button>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
