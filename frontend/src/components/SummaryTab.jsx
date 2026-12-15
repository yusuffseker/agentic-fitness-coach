import { useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import { computeProgress, formatMacro } from '../lib/nutritionMeta'
import { GOAL_LABELS } from '../lib/profileMeta'
import {
  formatTurkishDate,
  formatVolumeKg,
  getTodayIsoDate,
} from '../lib/workoutDraft'

export default function SummaryTab({
  meData,
  session,
  onGoToProfile,
  onGoToWorkout,
  onGoToNutrition,
}) {
  const [todayNutrition, setTodayNutrition] = useState(null)
  const [latestWorkout, setLatestWorkout] = useState(null)
  const [isLoadingLive, setIsLoadingLive] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    const today = getTodayIsoDate()

    async function loadLiveSummary() {
      setIsLoadingLive(true)
      try {
        const [nutritionRes, workoutsRes] = await Promise.allSettled([
          apiFetch(`/api/nutrition/logs?log_date=${encodeURIComponent(today)}`, {
            signal: controller.signal,
          }),
          apiFetch('/api/workouts', { signal: controller.signal }),
        ])

        if (controller.signal.aborted) return

        if (nutritionRes.status === 'fulfilled') {
          setTodayNutrition(nutritionRes.value)
        }
        if (workoutsRes.status === 'fulfilled' && Array.isArray(workoutsRes.value)) {
          setLatestWorkout(workoutsRes.value[0] || null)
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingLive(false)
        }
      }
    }

    loadLiveSummary()
    return () => controller.abort()
  }, [])

  const profile = meData?.profile || null
  const displayName = profile?.display_name
  const userEmail = meData?.email || session?.user?.email || ''
  const greetingName = displayName || userEmail || 'Sporcu'

  const calorieTarget = profile?.daily_calorie_target
  const proteinTarget = profile?.daily_protein_target
  const weightKg = profile?.weight_kg
  const goalLabel = profile?.goal ? GOAL_LABELS[profile.goal] || profile.goal : null

  const isProfileIncomplete =
    !calorieTarget || !proteinTarget || !weightKg || !goalLabel

  const totals = todayNutrition?.totals || {
    calories: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
  }
  const hasNutritionLogs = (todayNutrition?.logs?.length || 0) > 0
  const calorieProgress = computeProgress(totals.calories, calorieTarget)
  const proteinProgress = computeProgress(totals.protein_g, proteinTarget)

  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-zinc-900 border border-zinc-800 p-5">
        <p className="text-xs uppercase tracking-wider text-zinc-400 font-medium">
          Hoş geldin
        </p>
        <h1 className="mt-1 text-xl font-bold text-white break-all">
          {greetingName}
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Günlük hedeflerin ve özet durumun burada yer alır.
        </p>
      </section>

      {isProfileIncomplete && (
        <section className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-emerald-300">
              Profilini tamamla
            </h2>
            <p className="mt-0.5 text-xs text-zinc-300">
              Boy, kilo ve günlük makro hedeflerini ekleyerek özet panelini
              kişiselleştir.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToProfile}
            className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs px-4 py-2.5 transition cursor-pointer shrink-0"
          >
            Profile Git
          </button>
        </section>
      )}

      <section aria-label="Profil hedefleri">
        <h2 className="text-xs uppercase tracking-wider text-zinc-400 font-semibold mb-2.5 px-0.5">
          Hedeflerin ve Ölçümlerin
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4">
            <p className="text-xs text-zinc-400">Günlük Kalori</p>
            <p className="mt-1.5 text-xl font-bold text-white">
              {calorieTarget ? `${calorieTarget} kcal` : '—'}
            </p>
          </div>

          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4">
            <p className="text-xs text-zinc-400">Günlük Protein</p>
            <p className="mt-1.5 text-xl font-bold text-white">
              {proteinTarget ? `${proteinTarget} g` : '—'}
            </p>
          </div>

          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4">
            <p className="text-xs text-zinc-400">Güncel Kilo</p>
            <p className="mt-1.5 text-xl font-bold text-white">
              {weightKg !== null && weightKg !== undefined
                ? `${weightKg} kg`
                : '—'}
            </p>
          </div>

          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4">
            <p className="text-xs text-zinc-400">Hedef</p>
            <p className="mt-1.5 text-base font-semibold text-emerald-300 leading-snug">
              {goalLabel || '—'}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3" aria-label="Günlük modül özetleri">
        <h2 className="text-xs uppercase tracking-wider text-zinc-400 font-semibold px-0.5">
          Canlı Özet
        </h2>

        {isLoadingLive ? (
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-5 text-center">
            <p className="text-xs text-zinc-400">
              Günlük özet verileri yükleniyor...
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">
                  Bugünkü Beslenme
                </h3>
                <button
                  type="button"
                  onClick={onGoToNutrition}
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  Beslenmeye Git →
                </button>
              </div>

              {hasNutritionLogs ? (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-zinc-400">Kalori</span>
                      <span className="font-semibold text-white">
                        {totals.calories}
                        {calorieTarget ? ` / ${calorieTarget} kcal` : ' kcal'}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-950 border border-zinc-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          calorieProgress.isOver
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                        }`}
                        style={{ width: `${calorieProgress.widthPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-zinc-400">Protein</span>
                      <span className="font-semibold text-white">
                        {formatMacro(totals.protein_g)} g
                        {proteinTarget ? ` / ${proteinTarget} g` : ''}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-950 border border-zinc-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-sky-400"
                        style={{ width: `${proteinProgress.widthPercent}%` }}
                      />
                    </div>
                  </div>

                  <p className="text-[11px] text-zinc-400">
                    Karbonhidrat: {formatMacro(totals.carbs_g)} g · Yağ:{' '}
                    {formatMacro(totals.fat_g)} g
                  </p>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-zinc-400">
                    Bugün için henüz öğün kaydı eklenmemiş.
                  </p>
                  <button
                    type="button"
                    onClick={onGoToNutrition}
                    className="rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition cursor-pointer shrink-0"
                  >
                    + Öğün Ekle
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">Son Antrenman</h3>
                <button
                  type="button"
                  onClick={onGoToWorkout}
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  Antrenmana Git →
                </button>
              </div>

              {latestWorkout ? (
                <div className="space-y-2.5">
                  <div>
                    <p className="text-xs text-zinc-400">
                      {formatTurkishDate(latestWorkout.workout_date)}
                    </p>
                    <p className="text-base font-bold text-white break-words">
                      {latestWorkout.title}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-800/80">
                    <div>
                      <p className="text-[11px] text-zinc-400">Set</p>
                      <p className="text-sm font-semibold text-white">
                        {latestWorkout.total_sets}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-zinc-400">Hareket</p>
                      <p className="text-sm font-semibold text-white">
                        {latestWorkout.exercise_count}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-zinc-400">Hacim</p>
                      <p className="text-sm font-semibold text-emerald-300">
                        {formatVolumeKg(latestWorkout.total_volume_kg)} kg
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-zinc-400">
                    Henüz kayıtlı bir antrenman oturumu yok.
                  </p>
                  <button
                    type="button"
                    onClick={onGoToWorkout}
                    className="rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition cursor-pointer shrink-0"
                  >
                    Antrenman Başlat
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
