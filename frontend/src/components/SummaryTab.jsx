import { GOAL_LABELS } from '../lib/profileMeta'

export default function SummaryTab({
  meData,
  session,
  onGoToProfile,
}) {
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
          Bugünün Özeti
        </h2>

        <div className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-zinc-200">Antrenman</h3>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400">
              Yakında
            </span>
          </div>
          <p className="mt-1.5 text-xs text-zinc-400">
            Henüz kayıtlı antrenman yok. Program şablonları ve set takibi
            sonraki aşamada burada özetlenecek.
          </p>
        </div>

        <div className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-zinc-200">Beslenme</h3>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400">
              Yakında
            </span>
          </div>
          <p className="mt-1.5 text-xs text-zinc-400">
            Henüz öğün kaydı yok. Günlük kalori ve protein ilerlemen burada
            görünecek.
          </p>
        </div>
      </section>
    </div>
  )
}
