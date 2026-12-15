import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../lib/api'
import { formatTurkishDate, formatVolumeKg } from '../lib/workoutDraft'
import { formatMuscleGroup } from '../lib/workoutMeta'

export default function WorkoutDetailModal({
  sessionId,
  onClose,
  onDeleted,
}) {
  const [detail, setDetail] = useState(null)
  const [status, setStatus] = useState('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const loadDetail = useCallback(
    async (signal) => {
      setStatus('loading')
      setErrorMessage('')

      try {
        const data = await apiFetch(`/api/workouts/${sessionId}`, { signal })
        setDetail(data)
        setStatus('ready')
      } catch (error) {
        if (error.name === 'AbortError') return
        setErrorMessage(
          error.status === 404
            ? 'Antrenman oturumu bulunamadı.'
            : 'Antrenman detayı yüklenemedi. Lütfen tekrar deneyin.',
        )
        setStatus('error')
      }
    },
    [sessionId],
  )

  useEffect(() => {
    const controller = new AbortController()
    loadDetail(controller.signal)
    return () => controller.abort()
  }, [loadDetail])

  const groupedExercises = useMemo(() => {
    if (!detail?.sets?.length) return []
    const groups = []
    const byId = new Map()

    for (const setRow of detail.sets) {
      let group = byId.get(setRow.exercise_id)
      if (!group) {
        group = {
          exercise_id: setRow.exercise_id,
          name: setRow.exercise_name || 'Hareket',
          muscle_group: setRow.muscle_group || '',
          sets: [],
        }
        byId.set(setRow.exercise_id, group)
        groups.push(group)
      }
      group.sets.push(setRow)
    }

    return groups
  }, [detail])

  async function handleDelete() {
    setIsDeleting(true)
    setErrorMessage('')

    try {
      await apiFetch(`/api/workouts/${sessionId}`, {
        method: 'DELETE',
      })
      onDeleted(sessionId)
    } catch {
      setErrorMessage('Antrenman silinirken bir hata oluştu.')
      setIsDeleting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="workout-detail-title"
      className="fixed inset-0 z-30 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      <div className="w-full sm:max-w-xl max-h-[90dvh] bg-zinc-950 border-t sm:border border-zinc-800 rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        <div className="px-4 py-3.5 border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="workout-detail-title"
              className="text-base font-bold text-white truncate"
            >
              {detail?.title || 'Antrenman Detayı'}
            </h2>
            {detail?.workout_date && (
              <p className="text-xs text-zinc-400">
                {formatTurkishDate(detail.workout_date)}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-300 cursor-pointer shrink-0"
          >
            Kapat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {status === 'loading' && (
            <p className="py-8 text-center text-sm text-zinc-400">
              Antrenman detayları yükleniyor...
            </p>
          )}

          {status === 'error' && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/40 p-4 space-y-3">
              <p role="alert" className="text-sm text-red-300">
                {errorMessage}
              </p>
              <button
                type="button"
                onClick={() => loadDetail()}
                className="rounded-lg bg-zinc-800 hover:bg-zinc-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Tekrar Dene
              </button>
            </div>
          )}

          {status === 'ready' && detail && (
            <>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-3">
                  <p className="text-[11px] text-zinc-400">Toplam Set</p>
                  <p className="mt-0.5 text-base font-bold text-white">
                    {detail.total_sets}
                  </p>
                </div>
                <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-3">
                  <p className="text-[11px] text-zinc-400">Hareket</p>
                  <p className="mt-0.5 text-base font-bold text-white">
                    {detail.exercise_count}
                  </p>
                </div>
                <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-3">
                  <p className="text-[11px] text-zinc-400">Hacim</p>
                  <p className="mt-0.5 text-base font-bold text-emerald-300">
                    {formatVolumeKg(detail.total_volume_kg)} kg
                  </p>
                </div>
              </div>

              {detail.notes && (
                <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                    Notlar
                  </p>
                  <p className="mt-1 text-xs sm:text-sm text-zinc-200 whitespace-pre-line">
                    {detail.notes}
                  </p>
                </div>
              )}

              <div className="space-y-3">
                {groupedExercises.map((group, idx) => (
                  <section
                    key={group.exercise_id}
                    className="rounded-xl bg-zinc-900 border border-zinc-800 overflow-hidden"
                  >
                    <div className="px-3.5 py-2.5 border-b border-zinc-800 flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white">
                        <span className="text-emerald-400 mr-1.5">
                          {idx + 1}.
                        </span>
                        {group.name}
                      </h3>
                      <span className="text-[11px] text-zinc-400 shrink-0">
                        {formatMuscleGroup(group.muscle_group)}
                      </span>
                    </div>

                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="bg-zinc-950/60 text-[11px] uppercase text-zinc-400">
                        <tr>
                          <th className="py-2 px-3.5 font-medium">Set</th>
                          <th className="py-2 px-3 font-medium">Kg</th>
                          <th className="py-2 px-3 font-medium">Tekrar</th>
                          <th className="py-2 px-3.5 font-medium text-right">
                            RIR
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/70">
                        {group.sets.map((row) => (
                          <tr key={row.id} className="text-zinc-200">
                            <td className="py-2 px-3.5 font-mono text-zinc-400">
                              {row.set_number}
                            </td>
                            <td className="py-2 px-3 font-medium">
                              {row.weight_kg !== null &&
                              row.weight_kg !== undefined
                                ? `${row.weight_kg} kg`
                                : '—'}
                            </td>
                            <td className="py-2 px-3 font-semibold text-white">
                              {row.reps}
                            </td>
                            <td className="py-2 px-3.5 text-right text-zinc-400">
                              {row.rir !== null && row.rir !== undefined
                                ? row.rir
                                : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                ))}
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-500/10 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-300"
                >
                  {errorMessage}
                </div>
              )}

              <div className="pt-2 border-t border-zinc-800 flex items-center justify-end gap-2">
                {confirmDelete ? (
                  <>
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={isDeleting}
                      className="rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 px-4 py-2 text-xs font-semibold text-red-200 disabled:opacity-60 cursor-pointer"
                    >
                      {isDeleting ? 'Siliniyor...' : 'Silmeyi Onayla'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      disabled={isDeleting}
                      className="rounded-xl bg-zinc-800 hover:bg-zinc-700 px-3.5 py-2 text-xs text-zinc-300 cursor-pointer"
                    >
                      Vazgeç
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="rounded-xl bg-zinc-900 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/40 px-4 py-2 text-xs font-medium text-zinc-400 hover:text-red-300 transition cursor-pointer"
                  >
                    Antrenmanı Sil
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
