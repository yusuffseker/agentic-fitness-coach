import { useMemo, useState } from 'react'
import { apiFetch } from '../lib/api'
import {
  createEmptySetRow,
  formatVolumeKg,
} from '../lib/workoutDraft'
import {
  MUSCLE_GROUP_OPTIONS,
  formatEquipment,
  formatMuscleGroup,
} from '../lib/workoutMeta'

function formatTargetHint(exercise) {
  const hasSets =
    exercise.target_sets !== null && exercise.target_sets !== undefined
  const hasReps = Boolean(exercise.target_reps)

  if (hasSets && hasReps) return `Hedef: ${exercise.target_sets} × ${exercise.target_reps}`
  if (hasSets) return `Hedef: ${exercise.target_sets} set`
  if (hasReps) return `Hedef: ${exercise.target_reps}`
  return ''
}

export default function ActiveWorkoutView({
  draft,
  allExercises,
  onChangeDraft,
  onCancelDraft,
  onWorkoutSaved,
}) {
  const [isPickerOpen, setIsPickerOpen] = useState(false)
  const [pickerSearch, setPickerSearch] = useState('')
  const [pickerGroup, setPickerGroup] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const filteredExercises = useMemo(() => {
    const query = pickerSearch.trim().toLowerCase()
    return allExercises.filter((exercise) => {
      if (pickerGroup && exercise.muscle_group !== pickerGroup) return false
      if (query && !exercise.name.toLowerCase().includes(query)) return false
      return true
    })
  }, [allExercises, pickerGroup, pickerSearch])

  const liveSummary = useMemo(() => {
    let completedSets = 0
    let volume = 0

    for (const exercise of draft.exercises || []) {
      for (const row of exercise.sets || []) {
        const reps = Number(row.reps)
        if (Number.isInteger(reps) && reps >= 1) {
          completedSets += 1
          const weight = Number(row.weight_kg)
          if (row.weight_kg !== '' && Number.isFinite(weight) && weight >= 0) {
            volume += weight * reps
          }
        }
      }
    }

    return { completedSets, volume }
  }, [draft.exercises])

  function updateField(field, value) {
    setErrorMessage('')
    onChangeDraft({ ...draft, [field]: value })
  }

  function handleAddExercise(exercise) {
    setErrorMessage('')
    onChangeDraft({
      ...draft,
      exercises: [
        ...(draft.exercises || []),
        {
          key: `${exercise.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          exercise_id: exercise.id,
          name: exercise.name,
          muscle_group: exercise.muscle_group || '',
          equipment: exercise.equipment || '',
          target_sets: null,
          target_reps: null,
          sets: [createEmptySetRow()],
        },
      ],
    })
    setIsPickerOpen(false)
    setPickerSearch('')
    setPickerGroup('')
  }

  function handleRemoveExercise(exerciseIndex) {
    setErrorMessage('')
    onChangeDraft({
      ...draft,
      exercises: draft.exercises.filter((_, idx) => idx !== exerciseIndex),
    })
  }

  function handleAddSet(exerciseIndex) {
    setErrorMessage('')
    onChangeDraft({
      ...draft,
      exercises: draft.exercises.map((exercise, idx) => {
        if (idx !== exerciseIndex) return exercise
        return {
          ...exercise,
          sets: [...exercise.sets, createEmptySetRow()],
        }
      }),
    })
  }

  function handleRemoveSet(exerciseIndex, setIndex) {
    setErrorMessage('')
    onChangeDraft({
      ...draft,
      exercises: draft.exercises.map((exercise, idx) => {
        if (idx !== exerciseIndex) return exercise
        return {
          ...exercise,
          sets: exercise.sets.filter((_, sIdx) => sIdx !== setIndex),
        }
      }),
    })
  }

  function handleSetChange(exerciseIndex, setIndex, field, value) {
    setErrorMessage('')
    onChangeDraft({
      ...draft,
      exercises: draft.exercises.map((exercise, idx) => {
        if (idx !== exerciseIndex) return exercise
        return {
          ...exercise,
          sets: exercise.sets.map((row, sIdx) =>
            sIdx === setIndex ? { ...row, [field]: value } : row,
          ),
        }
      }),
    })
  }

  async function handleSaveWorkout(event) {
    event.preventDefault()
    setErrorMessage('')

    const cleanedTitle = (draft.title || '').trim()
    if (!cleanedTitle) {
      setErrorMessage('Lütfen antrenman başlığını girin.')
      return
    }
    if (cleanedTitle.length > 120) {
      setErrorMessage('Antrenman başlığı en fazla 120 karakter olabilir.')
      return
    }

    const payloadSets = []

    for (const exercise of draft.exercises || []) {
      let validSetNumber = 0

      for (let rowIdx = 0; rowIdx < (exercise.sets || []).length; rowIdx += 1) {
        const row = exercise.sets[rowIdx]
        const rawWeight = String(row.weight_kg ?? '').trim()
        const rawReps = String(row.reps ?? '').trim()
        const rawRir = String(row.rir ?? '').trim()

        if (!rawWeight && !rawReps && !rawRir) {
          continue
        }

        const parsedReps = Number(rawReps)
        if (!rawReps || !Number.isInteger(parsedReps) || parsedReps < 1 || parsedReps > 1000) {
          setErrorMessage(
            `${exercise.name} (${rowIdx + 1}. set) için geçerli bir tekrar sayısı (en az 1) girin.`,
          )
          return
        }

        let parsedWeight = null
        if (rawWeight !== '') {
          const numWeight = Number(rawWeight)
          if (!Number.isFinite(numWeight) || numWeight < 0 || numWeight > 9999.99) {
            setErrorMessage(
              `${exercise.name} (${rowIdx + 1}. set) için ağırlık 0 veya daha büyük olmalıdır.`,
            )
            return
          }
          parsedWeight = numWeight
        }

        let parsedRir = null
        if (rawRir !== '') {
          const numRir = Number(rawRir)
          if (!Number.isFinite(numRir) || numRir < 0 || numRir > 10) {
            setErrorMessage(
              `${exercise.name} (${rowIdx + 1}. set) için RIR değeri 0 ile 10 arasında olmalıdır.`,
            )
            return
          }
          parsedRir = numRir
        }

        validSetNumber += 1
        payloadSets.push({
          exercise_id: exercise.exercise_id,
          set_number: validSetNumber,
          weight_kg: parsedWeight,
          reps: parsedReps,
          rir: parsedRir,
          notes: null,
        })
      }
    }

    if (payloadSets.length === 0) {
      setErrorMessage(
        'Antrenmanı kaydetmek için en az 1 set (tekrar sayısıyla) girmelisiniz.',
      )
      return
    }

    setIsSaving(true)

    try {
      const created = await apiFetch('/api/workouts', {
        method: 'POST',
        body: {
          template_id: draft.template_id || null,
          title: cleanedTitle,
          workout_date: draft.workout_date || null,
          notes: (draft.notes || '').trim() || null,
          sets: payloadSets,
        },
      })
      onWorkoutSaved(created)
    } catch (error) {
      if (error.status === 422) {
        setErrorMessage(
          'Girilen set veya oturum bilgilerini kontrol edip tekrar deneyin.',
        )
      } else {
        setErrorMessage(
          'Antrenman kaydedilirken bir hata oluştu. Taslağınız güvende; tekrar deneyebilirsiniz.',
        )
      }
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSaveWorkout} className="space-y-4" noValidate>
      <section className="rounded-2xl bg-zinc-900 border border-emerald-500/35 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-3 py-1 text-xs font-semibold text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Aktif Antrenman · Taslak Otomatik Kayıtlı
          </span>

          {confirmCancel ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onCancelDraft}
                disabled={isSaving}
                className="rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-200 cursor-pointer"
              >
                İptali Onayla
              </button>
              <button
                type="button"
                onClick={() => setConfirmCancel(false)}
                disabled={isSaving}
                className="rounded-lg bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 text-xs text-zinc-300 cursor-pointer"
              >
                Vazgeç
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmCancel(true)}
              disabled={isSaving}
              className="rounded-lg bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/40 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-red-300 transition cursor-pointer"
            >
              İptal Et
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="workout_title"
              className="block text-xs font-medium text-zinc-400 mb-1"
            >
              Antrenman Başlığı
            </label>
            <input
              id="workout_title"
              type="text"
              maxLength={120}
              value={draft.title || ''}
              onChange={(event) => updateField('title', event.target.value)}
              disabled={isSaving}
              placeholder="Örn. İtiş Günü"
              className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-3 text-sm font-medium text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label
              htmlFor="workout_date"
              className="block text-xs font-medium text-zinc-400 mb-1"
            >
              Tarih
            </label>
            <input
              id="workout_date"
              type="date"
              value={draft.workout_date || ''}
              onChange={(event) =>
                updateField('workout_date', event.target.value)
              }
              disabled={isSaving}
              className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="workout_notes"
            className="block text-xs font-medium text-zinc-400 mb-1"
          >
            Genel Not (opsiyonel)
          </label>
          <textarea
            id="workout_notes"
            rows={2}
            maxLength={1000}
            value={draft.notes || ''}
            onChange={(event) => updateField('notes', event.target.value)}
            disabled={isSaving}
            placeholder="Enerji durumu, tempo veya dikkat edilen noktalar..."
            className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2">
            <p className="text-[11px] text-zinc-400">Girilen Set</p>
            <p className="text-base font-bold text-white">
              {liveSummary.completedSets}
            </p>
          </div>
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2">
            <p className="text-[11px] text-zinc-400">Toplam Hacim</p>
            <p className="text-base font-bold text-emerald-300">
              {formatVolumeKg(liveSummary.volume)} kg
            </p>
          </div>
        </div>
      </section>

      {(draft.exercises || []).length === 0 ? (
        <section className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-zinc-200">
            Henüz hareket eklenmedi
          </p>
          <p className="text-xs text-zinc-400">
            Aşağıdaki &ldquo;+ Hareket Ekle&rdquo; butonunu kullanarak ilk
            hareketini ekle.
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {draft.exercises.map((exercise, exIdx) => {
            const targetHint = formatTargetHint(exercise)
            return (
              <section
                key={exercise.key}
                className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-white break-words">
                      <span className="text-emerald-400 mr-1.5">
                        {exIdx + 1}.
                      </span>
                      {exercise.name}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      <span>{formatMuscleGroup(exercise.muscle_group)}</span>
                      {targetHint && (
                        <span className="rounded-full bg-zinc-800 border border-zinc-700 px-2 py-0.5 text-[11px] text-emerald-300 font-medium">
                          {targetHint}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveExercise(exIdx)}
                    disabled={isSaving}
                    className="rounded-lg bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/40 px-2.5 py-1.5 text-xs text-zinc-400 hover:text-red-300 transition cursor-pointer shrink-0"
                  >
                    Kaldır
                  </button>
                </div>

                <div className="grid grid-cols-[2.25rem_1fr_1fr_0.85fr_2.25rem] gap-2 px-1 text-[11px] font-semibold text-zinc-400 uppercase tracking-wide">
                  <span className="text-center">Set</span>
                  <span>Kg</span>
                  <span>Tekrar</span>
                  <span>RIR</span>
                  <span className="sr-only">Sil</span>
                </div>

                <div className="space-y-2">
                  {(exercise.sets || []).map((row, setIdx) => {
                    const prevWeight =
                      setIdx > 0 ? exercise.sets[setIdx - 1]?.weight_kg : ''
                    return (
                      <div
                        key={row.id}
                        className="grid grid-cols-[2.25rem_1fr_1fr_0.85fr_2.25rem] gap-2 items-center"
                      >
                        <span className="h-11 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center text-xs font-bold text-zinc-300">
                          {setIdx + 1}
                        </span>

                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          min={0}
                          value={row.weight_kg}
                          onChange={(event) =>
                            handleSetChange(
                              exIdx,
                              setIdx,
                              'weight_kg',
                              event.target.value,
                            )
                          }
                          disabled={isSaving}
                          placeholder={prevWeight || '0'}
                          aria-label={`${exercise.name} ${setIdx + 1}. set ağırlık kg`}
                          className="h-11 w-full rounded-xl bg-zinc-950 border border-zinc-700 px-2.5 text-sm font-medium text-white placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />

                        <input
                          type="number"
                          inputMode="numeric"
                          step="1"
                          min={1}
                          value={row.reps}
                          onChange={(event) =>
                            handleSetChange(
                              exIdx,
                              setIdx,
                              'reps',
                              event.target.value,
                            )
                          }
                          disabled={isSaving}
                          placeholder="10"
                          aria-label={`${exercise.name} ${setIdx + 1}. set tekrar`}
                          className="h-11 w-full rounded-xl bg-zinc-950 border border-zinc-700 px-2.5 text-sm font-medium text-white placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />

                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          min={0}
                          max={10}
                          value={row.rir}
                          onChange={(event) =>
                            handleSetChange(
                              exIdx,
                              setIdx,
                              'rir',
                              event.target.value,
                            )
                          }
                          disabled={isSaving}
                          placeholder="—"
                          aria-label={`${exercise.name} ${setIdx + 1}. set RIR`}
                          className="h-11 w-full rounded-xl bg-zinc-950 border border-zinc-700 px-2 text-sm text-white placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />

                        <button
                          type="button"
                          onClick={() => handleRemoveSet(exIdx, setIdx)}
                          disabled={isSaving}
                          aria-label={`${setIdx + 1}. seti sil`}
                          className="h-11 rounded-xl bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/40 text-zinc-400 hover:text-red-300 text-base font-medium transition cursor-pointer flex items-center justify-center"
                        >
                          ×
                        </button>
                      </div>
                    )
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => handleAddSet(exIdx)}
                  disabled={isSaving}
                  className="w-full rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 py-2.5 text-xs font-semibold text-zinc-200 transition cursor-pointer"
                >
                  + Set Ekle
                </button>
              </section>
            )
          })}
        </div>
      )}

      <section className="space-y-3">
        <button
          type="button"
          onClick={() => setIsPickerOpen((prev) => !prev)}
          disabled={isSaving}
          className="w-full rounded-2xl bg-zinc-900 hover:bg-zinc-800 border border-dashed border-zinc-700 py-3.5 text-sm font-semibold text-emerald-300 transition cursor-pointer"
        >
          {isPickerOpen ? 'Hareket Seçiciyi Kapat' : '+ Hareket Ekle'}
        </button>

        {isPickerOpen && (
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
            <input
              type="search"
              value={pickerSearch}
              onChange={(event) => setPickerSearch(event.target.value)}
              placeholder="Hareket kütüphanesinde ara..."
              aria-label="Hareket kütüphanesinde ara"
              className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPickerGroup('')}
                className={`rounded-full px-3 py-1.5 text-xs font-medium border transition cursor-pointer ${
                  pickerGroup === ''
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Tümü
              </button>
              {MUSCLE_GROUP_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPickerGroup(option.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium border transition cursor-pointer ${
                    pickerGroup === option.value
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="max-h-60 overflow-y-auto rounded-xl border border-zinc-800 divide-y divide-zinc-800/80 bg-zinc-950">
              {filteredExercises.length === 0 ? (
                <p className="p-4 text-xs text-zinc-400 text-center">
                  Eşleşen hareket bulunamadı.
                </p>
              ) : (
                filteredExercises.map((exercise) => (
                  <button
                    key={exercise.id}
                    type="button"
                    onClick={() => handleAddExercise(exercise)}
                    className="w-full text-left px-3.5 py-3 hover:bg-zinc-900 flex items-center justify-between gap-2 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-100 truncate">
                        {exercise.name}
                      </p>
                      <p className="text-xs text-zinc-400">
                        {formatMuscleGroup(exercise.muscle_group)}
                        {exercise.equipment
                          ? ` · ${formatEquipment(exercise.equipment)}`
                          : ''}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-emerald-400 shrink-0">
                      + Ekle
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </section>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl bg-red-500/10 border border-red-500/40 px-4 py-3 text-xs sm:text-sm text-red-300"
        >
          {errorMessage}
        </div>
      )}

      <button
        type="submit"
        disabled={isSaving}
        className="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 disabled:opacity-60 disabled:cursor-not-allowed text-zinc-950 font-bold text-sm py-4 transition cursor-pointer shadow-lg shadow-emerald-500/10"
      >
        {isSaving ? 'Kaydediliyor...' : 'Antrenmanı Kaydet'}
      </button>
    </form>
  )
}
