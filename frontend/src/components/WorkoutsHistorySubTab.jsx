import { useState } from 'react'
import { formatTurkishDate, formatVolumeKg } from '../lib/workoutDraft'
import WorkoutDetailModal from './WorkoutDetailModal'

export default function WorkoutsHistorySubTab({
  workouts,
  status,
  errorMessage,
  successMessage,
  onDismissSuccess,
  onRetry,
  onStartEmptyWorkout,
  onWorkoutDeleted,
}) {
  const [selectedSessionId, setSelectedSessionId] = useState(null)

  function handleDeleted(deletedId) {
    setSelectedSessionId(null)
    onWorkoutDeleted(deletedId)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">Antrenman Geçmişi</h2>
          <p className="text-xs text-zinc-400">
            Kayıtlı oturumların ve set hacmin
          </p>
        </div>

        <button
          type="button"
          onClick={onStartEmptyWorkout}
          className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs px-3.5 py-2.5 transition cursor-pointer shrink-0"
        >
          + Boş Antrenman Başlat
        </button>
      </div>

      {successMessage && (
        <div
          role="status"
          className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 px-3.5 py-3 text-xs sm:text-sm text-emerald-300 flex items-center justify-between gap-2"
        >
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={onDismissSuccess}
            className="text-emerald-200 hover:text-white font-semibold text-xs cursor-pointer shrink-0"
          >
            Kapat
          </button>
        </div>
      )}

      {status === 'loading' && (
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 text-center">
          <p className="text-sm text-zinc-400">Antrenmanlar yükleniyor...</p>
        </div>
      )}

      {status === 'error' && (
        <div className="rounded-2xl bg-zinc-900 border border-red-500/40 p-5 space-y-3">
          <p role="alert" className="text-sm text-red-300">
            {errorMessage}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
          >
            Tekrar Dene
          </button>
        </div>
      )}

      {status === 'ready' && workouts.length === 0 && (
        <div className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-7 text-center space-y-3">
          <div>
            <p className="text-sm font-semibold text-zinc-200">
              Henüz kayıtlı antrenmanın yok
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              Şablonlarından birini başlatabilir ya da hemen boş bir antrenman
              oturumu açabilirsin.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartEmptyWorkout}
            className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs px-4 py-2.5 transition cursor-pointer"
          >
            + Boş Antrenman Başlat
          </button>
        </div>
      )}

      {status === 'ready' && workouts.length > 0 && (
        <div className="space-y-3">
          {workouts.map((session) => (
            <button
              key={session.id}
              type="button"
              onClick={() => setSelectedSessionId(session.id)}
              className="w-full text-left rounded-2xl bg-zinc-900 hover:bg-zinc-900/80 border border-zinc-800 hover:border-zinc-700 p-4 space-y-3 transition cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-zinc-400">
                    {formatTurkishDate(session.workout_date)}
                  </p>
                  <h3 className="mt-0.5 text-base font-bold text-white break-words">
                    {session.title}
                  </h3>
                </div>

                <span className="text-xs font-medium text-emerald-400 shrink-0">
                  Detay →
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-800/80">
                <div>
                  <p className="text-[11px] text-zinc-400">Set</p>
                  <p className="text-sm font-semibold text-white">
                    {session.total_sets}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">Hareket</p>
                  <p className="text-sm font-semibold text-white">
                    {session.exercise_count}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">Hacim</p>
                  <p className="text-sm font-semibold text-emerald-300">
                    {formatVolumeKg(session.total_volume_kg)} kg
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {selectedSessionId && (
        <WorkoutDetailModal
          sessionId={selectedSessionId}
          onClose={() => setSelectedSessionId(null)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  )
}
