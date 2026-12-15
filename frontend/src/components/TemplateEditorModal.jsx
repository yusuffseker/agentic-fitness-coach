import { useMemo, useState } from 'react'
import { apiFetch } from '../lib/api'
import {
  MUSCLE_GROUP_OPTIONS,
  formatEquipment,
  formatMuscleGroup,
} from '../lib/workoutMeta'

function buildInitialItems(template) {
  if (!template?.exercises?.length) return []
  return template.exercises.map((item, idx) => ({
    key: `${item.exercise_id}-${idx}`,
    exercise_id: item.exercise_id,
    name: item.name || 'Hareket',
    muscle_group: item.muscle_group || '',
    equipment: item.equipment || '',
    target_sets:
      item.target_sets !== null && item.target_sets !== undefined
        ? String(item.target_sets)
        : '',
    target_reps: item.target_reps ?? '',
  }))
}

export default function TemplateEditorModal({
  template,
  allExercises,
  onClose,
  onSaved,
}) {
  const isEditing = Boolean(template?.id)
  const [name, setName] = useState(template?.name ?? '')
  const [notes, setNotes] = useState(template?.notes ?? '')
  const [items, setItems] = useState(() => buildInitialItems(template))
  const [pickerSearch, setPickerSearch] = useState('')
  const [pickerGroup, setPickerGroup] = useState('')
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

  function handleAddExercise(exercise) {
    setItems((prev) => [
      ...prev,
      {
        key: `${exercise.id}-${Date.now()}-${Math.random()}`,
        exercise_id: exercise.id,
        name: exercise.name,
        muscle_group: exercise.muscle_group,
        equipment: exercise.equipment || '',
        target_sets: '3',
        target_reps: '8-12',
      },
    ])
    setErrorMessage('')
  }

  function handleMoveItem(index, direction) {
    const nextIndex = index + direction
    if (nextIndex < 0 || nextIndex >= items.length) return
    setItems((prev) => {
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(nextIndex, 0, moved)
      return next
    })
  }

  function handleRemoveItem(index) {
    setItems((prev) => prev.filter((_, idx) => idx !== index))
  }

  function handleItemFieldChange(index, field, value) {
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    )
    setErrorMessage('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')

    const cleanedName = name.trim()
    if (!cleanedName) {
      setErrorMessage('Lütfen şablon adını girin.')
      return
    }
    if (cleanedName.length > 120) {
      setErrorMessage('Şablon adı en fazla 120 karakter olabilir.')
      return
    }

    const formattedExercises = []
    for (let idx = 0; idx < items.length; idx += 1) {
      const item = items[idx]
      let parsedSets = null

      if (item.target_sets.trim() !== '') {
        const num = Number(item.target_sets)
        if (!Number.isInteger(num) || num < 1 || num > 50) {
          setErrorMessage(
            `${item.name} için hedef set 1 ile 50 arasında tam sayı olmalıdır.`,
          )
          return
        }
        parsedSets = num
      }

      formattedExercises.push({
        exercise_id: item.exercise_id,
        order_index: idx,
        target_sets: parsedSets,
        target_reps: item.target_reps.trim() || null,
      })
    }

    setIsSaving(true)

    try {
      const saved = await apiFetch(
        isEditing ? `/api/templates/${template.id}` : '/api/templates',
        {
          method: isEditing ? 'PUT' : 'POST',
          body: {
            name: cleanedName,
            notes: notes.trim() || null,
            exercises: formattedExercises,
          },
        },
      )
      onSaved(saved, isEditing)
    } catch (error) {
      setErrorMessage(
        error.status === 422
          ? 'Şablon bilgilerini kontrol edin.'
          : 'Şablon kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-editor-title"
      className="fixed inset-0 z-30 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      <div className="w-full sm:max-w-xl max-h-[92dvh] bg-zinc-950 border-t sm:border border-zinc-800 rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        <div className="px-4 py-3.5 border-b border-zinc-800 flex items-center justify-between gap-3">
          <h2
            id="template-editor-title"
            className="text-base font-bold text-white"
          >
            {isEditing ? 'Şablonu Düzenle' : 'Yeni Şablon Oluştur'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-300 cursor-pointer"
          >
            Kapat
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-4 py-4 space-y-5"
          noValidate
        >
          <div className="space-y-3">
            <div>
              <label
                htmlFor="template_name"
                className="block text-xs font-medium text-zinc-300 mb-1"
              >
                Şablon Adı
              </label>
              <input
                id="template_name"
                type="text"
                maxLength={120}
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  setErrorMessage('')
                }}
                disabled={isSaving}
                placeholder="Örn. İtiş Günü (Push A)"
                className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="template_notes"
                className="block text-xs font-medium text-zinc-300 mb-1"
              >
                Notlar (opsiyonel)
              </label>
              <textarea
                id="template_notes"
                rows={2}
                maxLength={1000}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                disabled={isSaving}
                placeholder="Örn. Setler arası 2 dk dinlenme"
                className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
              />
            </div>
          </div>

          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs uppercase tracking-wider font-semibold text-zinc-400">
                Şablondaki Hareketler ({items.length})
              </h3>
            </div>

            {items.length === 0 ? (
              <div className="rounded-xl bg-zinc-900/60 border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-400">
                Aşağıdaki hareket kütüphanesinden şablona hareket ekleyin.
              </div>
            ) : (
              <ul className="space-y-2.5">
                {items.map((item, idx) => (
                  <li
                    key={item.key}
                    className="rounded-xl bg-zinc-900 border border-zinc-800 p-3 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white">
                          <span className="text-emerald-400 mr-1.5">
                            {idx + 1}.
                          </span>
                          {item.name}
                        </p>
                        <p className="text-xs text-zinc-400">
                          {formatMuscleGroup(item.muscle_group)}
                          {item.equipment
                            ? ` · ${formatEquipment(item.equipment)}`
                            : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveItem(idx, -1)}
                          disabled={idx === 0 || isSaving}
                          aria-label="Yukarı taşı"
                          className="rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 px-2 py-1 text-xs text-zinc-300 disabled:opacity-35 cursor-pointer"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveItem(idx, 1)}
                          disabled={idx === items.length - 1 || isSaving}
                          aria-label="Aşağı taşı"
                          className="rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 px-2 py-1 text-xs text-zinc-300 disabled:opacity-35 cursor-pointer"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          disabled={isSaving}
                          className="rounded-lg bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/40 px-2 py-1 text-xs text-zinc-400 hover:text-red-300 cursor-pointer"
                        >
                          Çıkar
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">
                          Hedef Set
                        </label>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={50}
                          value={item.target_sets}
                          onChange={(event) =>
                            handleItemFieldChange(
                              idx,
                              'target_sets',
                              event.target.value,
                            )
                          }
                          disabled={isSaving}
                          placeholder="3"
                          className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2.5 py-1.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">
                          Hedef Tekrar
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={item.target_reps}
                          onChange={(event) =>
                            handleItemFieldChange(
                              idx,
                              'target_reps',
                              event.target.value,
                            )
                          }
                          disabled={isSaving}
                          placeholder="8-12"
                          className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2.5 py-1.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-2.5 pt-2 border-t border-zinc-800">
            <h3 className="text-xs uppercase tracking-wider font-semibold text-zinc-400">
              Hareket Ekle
            </h3>

            <input
              type="search"
              value={pickerSearch}
              onChange={(event) => setPickerSearch(event.target.value)}
              placeholder="Hareket ara..."
              aria-label="Kütüphaneden hareket ara"
              className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPickerGroup('')}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition cursor-pointer ${
                  pickerGroup === ''
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Tümü
              </button>
              {MUSCLE_GROUP_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPickerGroup(option.value)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition cursor-pointer ${
                    pickerGroup === option.value
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="max-h-52 overflow-y-auto rounded-xl border border-zinc-800 divide-y divide-zinc-800/80 bg-zinc-900/50">
              {filteredExercises.length === 0 ? (
                <p className="p-3 text-xs text-zinc-400 text-center">
                  Eşleşen hareket bulunamadı.
                </p>
              ) : (
                filteredExercises.map((exercise) => (
                  <div
                    key={exercise.id}
                    className="px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-medium text-zinc-100 truncate">
                        {exercise.name}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {formatMuscleGroup(exercise.muscle_group)}
                        {exercise.equipment
                          ? ` · ${formatEquipment(exercise.equipment)}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddExercise(exercise)}
                      disabled={isSaving}
                      className="rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 px-2.5 py-1 text-xs font-semibold text-emerald-300 transition cursor-pointer shrink-0"
                    >
                      + Ekle
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl bg-red-500/10 border border-red-500/40 px-3.5 py-3 text-xs text-red-300"
            >
              {errorMessage}
            </div>
          )}

          <div className="sticky bottom-0 bg-zinc-950 pt-3 pb-1 border-t border-zinc-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 px-4 py-2.5 text-xs font-medium text-zinc-300 transition cursor-pointer"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-zinc-950 font-semibold text-xs px-5 py-2.5 transition cursor-pointer"
            >
              {isSaving ? 'Kaydediliyor...' : 'Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
