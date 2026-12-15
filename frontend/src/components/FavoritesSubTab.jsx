import { useState } from 'react'
import { apiFetch } from '../lib/api'
import {
  MEAL_TYPE_LABELS,
  MEAL_TYPE_OPTIONS,
  SERVING_MULTIPLIERS,
  formatMacro,
} from '../lib/nutritionMeta'
import { formatTurkishDate } from '../lib/workoutDraft'

export default function FavoritesSubTab({
  selectedDate,
  favorites,
  status,
  errorMessage,
  onRetry,
  onFavoritesChanged,
  onFavoriteLogged,
}) {
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [servingDesc, setServingDesc] = useState('')
  const [calories, setCalories] = useState('')
  const [proteinG, setProteinG] = useState('')
  const [carbsG, setCarbsG] = useState('')
  const [fatG, setFatG] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [createError, setCreateError] = useState('')

  const [quickLogId, setQuickLogId] = useState(null)
  const [quickMealType, setQuickMealType] = useState('lunch')
  const [quickServings, setQuickServings] = useState(1)
  const [isQuickLogging, setIsQuickLogging] = useState(false)
  const [feedbackMessage, setFeedbackMessage] = useState('')
  const [actionError, setActionError] = useState('')

  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)

  async function handleCreateSubmit(event) {
    event.preventDefault()
    setCreateError('')

    const cleanedName = name.trim()
    if (!cleanedName) {
      setCreateError('Lütfen yemek adını girin.')
      return
    }

    const parsedCalories = Number(calories)
    if (
      calories.trim() === '' ||
      !Number.isInteger(parsedCalories) ||
      parsedCalories < 0 ||
      parsedCalories > 50000
    ) {
      setCreateError('Kalori 0 veya daha büyük bir tam sayı olmalıdır.')
      return
    }

    const parsedProtein = proteinG.trim() === '' ? 0 : Number(proteinG)
    const parsedCarbs = carbsG.trim() === '' ? 0 : Number(carbsG)
    const parsedFat = fatG.trim() === '' ? 0 : Number(fatG)

    if (
      !Number.isFinite(parsedProtein) ||
      parsedProtein < 0 ||
      !Number.isFinite(parsedCarbs) ||
      parsedCarbs < 0 ||
      !Number.isFinite(parsedFat) ||
      parsedFat < 0
    ) {
      setCreateError('Makro değerleri negatif olamaz.')
      return
    }

    setIsCreating(true)

    try {
      await apiFetch('/api/nutrition/favorites', {
        method: 'POST',
        body: {
          name: cleanedName,
          serving_desc: servingDesc.trim() || null,
          calories: parsedCalories,
          protein_g: parsedProtein,
          carbs_g: parsedCarbs,
          fat_g: parsedFat,
        },
      })
      setName('')
      setServingDesc('')
      setCalories('')
      setProteinG('')
      setCarbsG('')
      setFatG('')
      setIsCreateOpen(false)
      onFavoritesChanged()
    } catch (error) {
      setCreateError(
        error.status === 422
          ? 'Girilen değerleri kontrol edin.'
          : 'Favori yemek eklenirken bir hata oluştu.',
      )
    } finally {
      setIsCreating(false)
    }
  }

  async function handleQuickLog(favorite) {
    setActionError('')
    setFeedbackMessage('')
    setIsQuickLogging(true)

    try {
      await apiFetch(`/api/nutrition/favorites/${favorite.id}/log`, {
        method: 'POST',
        body: {
          log_date: selectedDate,
          meal_type: quickMealType,
          servings: quickServings,
        },
      })
      setQuickLogId(null)
      setFeedbackMessage(
        `"${favorite.name}" (${quickServings}x) ${MEAL_TYPE_LABELS[quickMealType]} öğününe eklendi.`,
      )
      onFavoriteLogged()
    } catch {
      setActionError('Favori yemek günlüğe eklenirken bir hata oluştu.')
    } finally {
      setIsQuickLogging(false)
    }
  }

  async function handleDelete(favoriteId) {
    setActionError('')
    setDeletingId(favoriteId)

    try {
      await apiFetch(`/api/nutrition/favorites/${favoriteId}`, {
        method: 'DELETE',
      })
      setConfirmDeleteId(null)
      if (quickLogId === favoriteId) setQuickLogId(null)
      onFavoritesChanged()
    } catch {
      setActionError('Favori yemek silinirken bir hata oluştu.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">Favori Yemeklerim</h2>
          <p className="text-xs text-zinc-400">
            Seçili gün: {formatTurkishDate(selectedDate)}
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
          {isCreateOpen ? 'Formu Kapat' : '+ Yeni Favori Ekle'}
        </button>
      </div>

      {isCreateOpen && (
        <section className="rounded-2xl bg-zinc-900 border border-emerald-500/30 p-4">
          <h3 className="text-sm font-semibold text-white mb-3">
            Yeni Favori Yemek
          </h3>

          <form onSubmit={handleCreateSubmit} className="space-y-3" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="fav_name"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Yemek Adı
                </label>
                <input
                  id="fav_name"
                  type="text"
                  maxLength={160}
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value)
                    setCreateError('')
                  }}
                  disabled={isCreating}
                  placeholder="Örn. Yulaf + Whey"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="fav_serving"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Porsiyon Açıklaması (opsiyonel)
                </label>
                <input
                  id="fav_serving"
                  type="text"
                  maxLength={120}
                  value={servingDesc}
                  onChange={(event) => setServingDesc(event.target.value)}
                  disabled={isCreating}
                  placeholder="Örn. 1 kase (80g yulaf + 1 ölçek)"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label
                  htmlFor="fav_calories"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Kalori (kcal)
                </label>
                <input
                  id="fav_calories"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={calories}
                  onChange={(event) => {
                    setCalories(event.target.value)
                    setCreateError('')
                  }}
                  disabled={isCreating}
                  placeholder="420"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="fav_protein"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Protein (g)
                </label>
                <input
                  id="fav_protein"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={0}
                  value={proteinG}
                  onChange={(event) => setProteinG(event.target.value)}
                  disabled={isCreating}
                  placeholder="32"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="fav_carbs"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Karb (g)
                </label>
                <input
                  id="fav_carbs"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={0}
                  value={carbsG}
                  onChange={(event) => setCarbsG(event.target.value)}
                  disabled={isCreating}
                  placeholder="50"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="fav_fat"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Yağ (g)
                </label>
                <input
                  id="fav_fat"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={0}
                  value={fatG}
                  onChange={(event) => setFatG(event.target.value)}
                  disabled={isCreating}
                  placeholder="8"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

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

      {feedbackMessage && (
        <div
          role="status"
          className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-300 flex items-center justify-between gap-2"
        >
          <span>{feedbackMessage}</span>
          <button
            type="button"
            onClick={() => setFeedbackMessage('')}
            className="text-emerald-200 hover:text-white font-semibold cursor-pointer shrink-0"
          >
            Kapat
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-xl bg-red-500/10 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-300"
        >
          {actionError}
        </div>
      )}

      {status === 'loading' && (
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 text-center">
          <p className="text-sm text-zinc-400">Favoriler yükleniyor...</p>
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

      {status === 'ready' && favorites.length === 0 && (
        <div className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-7 text-center space-y-3">
          <div>
            <p className="text-sm font-semibold text-zinc-200">
              Henüz favori yemeğin yok
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              Sık yediğin öğünleri favorilere ekleyerek tek tıkla günlüğe
              işleyebilirsin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs px-4 py-2.5 transition cursor-pointer"
          >
            + İlk Favorini Ekle
          </button>
        </div>
      )}

      {status === 'ready' && favorites.length > 0 && (
        <div className="space-y-3">
          {favorites.map((fav) => {
            const isQuickOpen = quickLogId === fav.id
            const isConfirmingDelete = confirmDeleteId === fav.id
            const isDeleting = deletingId === fav.id
            const scaledCalories = Math.round(fav.calories * quickServings)
            const scaledProtein = formatMacro(fav.protein_g * quickServings)

            return (
              <article
                key={fav.id}
                className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-white break-words">
                      {fav.name}
                    </h3>
                    {fav.serving_desc && (
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {fav.serving_desc}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-zinc-400">
                      <span className="text-zinc-100 font-semibold">
                        {fav.calories} kcal
                      </span>{' '}
                      · P:{formatMacro(fav.protein_g)}g · K:
                      {formatMacro(fav.carbs_g)}g · Y:{formatMacro(fav.fat_g)}g
                    </p>
                  </div>
                </div>

                {isQuickOpen && (
                  <div className="rounded-xl bg-zinc-950 border border-emerald-500/35 p-3 space-y-3">
                    <div>
                      <p className="text-[11px] font-medium text-zinc-400 mb-1.5">
                        Öğün Seç
                      </p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {MEAL_TYPE_OPTIONS.map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setQuickMealType(option.value)}
                            disabled={isQuickLogging}
                            className={`rounded-lg py-1.5 px-1 text-[11px] font-semibold border transition cursor-pointer ${
                              quickMealType === option.value
                                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-medium text-zinc-400 mb-1.5">
                        Porsiyon Çarpanı
                      </p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {SERVING_MULTIPLIERS.map((multiplier) => (
                          <button
                            key={multiplier}
                            type="button"
                            onClick={() => setQuickServings(multiplier)}
                            disabled={isQuickLogging}
                            className={`rounded-lg py-1.5 text-xs font-semibold border transition cursor-pointer ${
                              quickServings === multiplier
                                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            {multiplier}x
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-800">
                      <span className="text-xs text-zinc-300">
                        <strong className="text-white">
                          {scaledCalories} kcal
                        </strong>{' '}
                        · {scaledProtein}g P
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQuickLogId(null)}
                          disabled={isQuickLogging}
                          className="rounded-lg bg-zinc-900 hover:bg-zinc-800 px-3 py-1.5 text-xs text-zinc-300 cursor-pointer"
                        >
                          Vazgeç
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickLog(fav)}
                          disabled={isQuickLogging}
                          className="rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 px-3.5 py-1.5 text-xs font-bold text-zinc-950 cursor-pointer"
                        >
                          {isQuickLogging ? 'Ekleniyor...' : 'Ekle'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                  <button
                    type="button"
                    onClick={() => {
                      setActionError('')
                      setFeedbackMessage('')
                      if (isQuickOpen) {
                        setQuickLogId(null)
                      } else {
                        setQuickServings(1)
                        setQuickLogId(fav.id)
                      }
                    }}
                    className="rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition cursor-pointer"
                  >
                    {isQuickOpen ? 'Kapat' : 'Günlüğe Ekle'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    {isConfirmingDelete ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDelete(fav.id)}
                          disabled={isDeleting}
                          className="rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 px-2.5 py-1.5 text-xs font-semibold text-red-200 cursor-pointer"
                        >
                          {isDeleting ? 'Siliniyor...' : 'Onayla'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isDeleting}
                          className="rounded-lg bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 cursor-pointer"
                        >
                          İptal
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setActionError('')
                          setConfirmDeleteId(fav.id)
                        }}
                        className="rounded-lg bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/40 px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-red-300 transition cursor-pointer"
                      >
                        Sil
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
