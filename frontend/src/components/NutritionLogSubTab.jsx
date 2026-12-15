import { useMemo, useState } from 'react'
import { apiFetch } from '../lib/api'
import {
  MEAL_TYPE_OPTIONS,
  computeProgress,
  formatMacro,
  shiftIsoDate,
} from '../lib/nutritionMeta'
import { formatTurkishDate, getTodayIsoDate } from '../lib/workoutDraft'
import AiFoodLoggerCard from './AiFoodLoggerCard'

export default function NutritionLogSubTab({
  selectedDate,
  onChangeDate,
  dailyData,
  status,
  errorMessage,
  profile,
  onRetry,
  onLogsChanged,
  onFavoritesChanged,
}) {
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [mealType, setMealType] = useState('breakfast')
  const [foodName, setFoodName] = useState('')
  const [calories, setCalories] = useState('')
  const [proteinG, setProteinG] = useState('')
  const [carbsG, setCarbsG] = useState('')
  const [fatG, setFatG] = useState('')
  const [saveAsFavorite, setSaveAsFavorite] = useState(false)
  const [servingDesc, setServingDesc] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [formNotice, setFormNotice] = useState('')

  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [deleteError, setDeleteError] = useState('')

  const todayIso = getTodayIsoDate()
  const isToday = selectedDate === todayIso

  const totals = dailyData?.totals || {
    calories: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
  }
  const logs = dailyData?.logs || []

  const calorieTarget = profile?.daily_calorie_target || null
  const proteinTarget = profile?.daily_protein_target || null

  const calorieProgress = computeProgress(totals.calories, calorieTarget)
  const proteinProgress = computeProgress(totals.protein_g, proteinTarget)

  const logsByMeal = useMemo(() => {
    const grouped = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    }
    for (const item of logs) {
      const key = grouped[item.meal_type] ? item.meal_type : 'snack'
      grouped[key].push(item)
    }
    return grouped
  }, [logs])

  function openAddFormForMeal(nextMealType) {
    setMealType(nextMealType)
    setFormError('')
    setFormNotice('')
    setIsAddOpen(true)
  }

  function resetForm() {
    setFoodName('')
    setCalories('')
    setProteinG('')
    setCarbsG('')
    setFatG('')
    setSaveAsFavorite(false)
    setServingDesc('')
  }

  async function handleAddSubmit(event) {
    event.preventDefault()
    setFormError('')
    setFormNotice('')

    const cleanedName = foodName.trim()
    if (!cleanedName) {
      setFormError('Lütfen yemek adını girin.')
      return
    }

    const parsedCalories = Number(calories)
    if (
      calories.trim() === '' ||
      !Number.isInteger(parsedCalories) ||
      parsedCalories < 0 ||
      parsedCalories > 50000
    ) {
      setFormError('Kalori 0 veya daha büyük bir tam sayı olmalıdır.')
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
      setFormError('Protein, karbonhidrat ve yağ değerleri negatif olamaz.')
      return
    }

    setIsSubmitting(true)

    try {
      await apiFetch('/api/nutrition/logs', {
        method: 'POST',
        body: {
          log_date: selectedDate,
          meal_type: mealType,
          food_name: cleanedName,
          calories: parsedCalories,
          protein_g: parsedProtein,
          carbs_g: parsedCarbs,
          fat_g: parsedFat,
          source: 'manual',
        },
      })

      let favoriteWarning = ''
      if (saveAsFavorite) {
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
          onFavoritesChanged()
        } catch {
          favoriteWarning = ' (Favorilere eklenirken hata oluştu.)'
        }
      }

      resetForm()
      setIsAddOpen(false)
      setFormNotice(
        `"${cleanedName}" günlüğe eklendi.${favoriteWarning}`,
      )
      onLogsChanged()
    } catch (error) {
      setFormError(
        error.status === 422
          ? 'Girilen değerleri kontrol edip tekrar deneyin.'
          : 'Yemek kaydedilirken bir hata oluştu.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDelete(logId) {
    setDeleteError('')
    setDeletingId(logId)

    try {
      await apiFetch(`/api/nutrition/logs/${logId}`, {
        method: 'DELETE',
      })
      setConfirmDeleteId(null)
      onLogsChanged()
    } catch {
      setDeleteError('Kayıt silinirken bir hata oluştu.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onChangeDate(shiftIsoDate(selectedDate, -1))}
            aria-label="Önceki gün"
            className="rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-200 transition cursor-pointer"
          >
            ← Önceki
          </button>

          <div className="text-center min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-white truncate">
              {isToday ? 'Bugün · ' : ''}
              {formatTurkishDate(selectedDate)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onChangeDate(shiftIsoDate(selectedDate, 1))}
            aria-label="Sonraki gün"
            className="rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-200 transition cursor-pointer"
          >
            Sonraki →
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(event) => {
              if (event.target.value) onChangeDate(event.target.value)
            }}
            aria-label="Tarih seç"
            className="flex-1 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />

          {!isToday && (
            <button
              type="button"
              onClick={() => onChangeDate(todayIso)}
              className="rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-300 transition cursor-pointer shrink-0"
            >
              Bugün
            </button>
          )}
        </div>
      </section>

      <AiFoodLoggerCard
        selectedDate={selectedDate}
        onLogsSaved={(count) => {
          setFormNotice(
            count === 1
              ? 'AI ile hesaplanan yemek günlüğe kaydedildi.'
              : `AI ile hesaplanan ${count} yemek günlüğe kaydedildi.`,
          )
          onLogsChanged()
        }}
      />

      <section className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-4">
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">Kalori</span>
            <span className="text-sm font-bold text-white">
              {totals.calories}{' '}
              <span className="text-zinc-400 font-normal">
                {calorieTarget ? `/ ${calorieTarget} kcal` : 'kcal'}
              </span>
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-zinc-950 border border-zinc-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                calorieProgress.isOver ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${calorieProgress.widthPercent}%` }}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">Protein</span>
            <span className="text-sm font-bold text-white">
              {formatMacro(totals.protein_g)} g{' '}
              <span className="text-zinc-400 font-normal">
                {proteinTarget ? `/ ${proteinTarget} g` : ''}
              </span>
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-zinc-950 border border-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-sky-400 transition-all"
              style={{ width: `${proteinProgress.widthPercent}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-zinc-800/80">
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2">
            <p className="text-[11px] text-zinc-400">Karbonhidrat</p>
            <p className="text-sm font-semibold text-white">
              {formatMacro(totals.carbs_g)} g
            </p>
          </div>
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2">
            <p className="text-[11px] text-zinc-400">Yağ</p>
            <p className="text-sm font-semibold text-white">
              {formatMacro(totals.fat_g)} g
            </p>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-white">Öğün Kayıtları</h2>
        <button
          type="button"
          onClick={() => {
            setIsAddOpen((prev) => !prev)
            setFormError('')
            setFormNotice('')
          }}
          className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs px-3.5 py-2.5 transition cursor-pointer shrink-0"
        >
          {isAddOpen ? 'Formu Kapat' : '+ Yemek Ekle'}
        </button>
      </div>

      {formNotice && (
        <div
          role="status"
          className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-300 flex items-center justify-between gap-2"
        >
          <span>{formNotice}</span>
          <button
            type="button"
            onClick={() => setFormNotice('')}
            className="text-emerald-200 hover:text-white font-semibold cursor-pointer shrink-0"
          >
            Kapat
          </button>
        </div>
      )}

      {isAddOpen && (
        <section className="rounded-2xl bg-zinc-900 border border-emerald-500/30 p-4">
          <h3 className="text-sm font-semibold text-white mb-3">
            Manuel Yemek Ekle
          </h3>

          <form onSubmit={handleAddSubmit} className="space-y-3" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="food_name"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Yemek Adı
                </label>
                <input
                  id="food_name"
                  type="text"
                  maxLength={160}
                  value={foodName}
                  onChange={(event) => {
                    setFoodName(event.target.value)
                    setFormError('')
                  }}
                  disabled={isSubmitting}
                  placeholder="Örn. Izgara Tavuk Göğsü (150g)"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="meal_type"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Öğün
                </label>
                <select
                  id="meal_type"
                  value={mealType}
                  onChange={(event) => setMealType(event.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {MEAL_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label
                  htmlFor="food_calories"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Kalori (kcal)
                </label>
                <input
                  id="food_calories"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={calories}
                  onChange={(event) => {
                    setCalories(event.target.value)
                    setFormError('')
                  }}
                  disabled={isSubmitting}
                  placeholder="250"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="food_protein"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Protein (g)
                </label>
                <input
                  id="food_protein"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={0}
                  value={proteinG}
                  onChange={(event) => setProteinG(event.target.value)}
                  disabled={isSubmitting}
                  placeholder="0"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="food_carbs"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Karb (g)
                </label>
                <input
                  id="food_carbs"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={0}
                  value={carbsG}
                  onChange={(event) => setCarbsG(event.target.value)}
                  disabled={isSubmitting}
                  placeholder="0"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="food_fat"
                  className="block text-xs font-medium text-zinc-300 mb-1"
                >
                  Yağ (g)
                </label>
                <input
                  id="food_fat"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={0}
                  value={fatG}
                  onChange={(event) => setFatG(event.target.value)}
                  disabled={isSubmitting}
                  placeholder="0"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={saveAsFavorite}
                  onChange={(event) => setSaveAsFavorite(event.target.checked)}
                  disabled={isSubmitting}
                  className="w-4 h-4 rounded border-zinc-700 bg-zinc-950 accent-emerald-500"
                />
                Favorilere de kaydet
              </label>

              {saveAsFavorite && (
                <input
                  type="text"
                  maxLength={120}
                  value={servingDesc}
                  onChange={(event) => setServingDesc(event.target.value)}
                  disabled={isSubmitting}
                  placeholder="Porsiyon açıklaması (opsiyonel, örn. 1 porsiyon / 150g)"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              )}
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-xl bg-red-500/10 border border-red-500/40 px-3 py-2.5 text-xs text-red-300"
              >
                {formError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsAddOpen(false)
                  setFormError('')
                }}
                disabled={isSubmitting}
                className="rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 transition cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-zinc-950 font-semibold text-xs px-4 py-2 transition cursor-pointer"
              >
                {isSubmitting ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </form>
        </section>
      )}

      {deleteError && (
        <div
          role="alert"
          className="rounded-xl bg-red-500/10 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-300"
        >
          {deleteError}
        </div>
      )}

      {status === 'loading' && (
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 text-center">
          <p className="text-sm text-zinc-400">Beslenme günlüğü yükleniyor...</p>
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

      {status === 'ready' && (
        <div className="space-y-3">
          {MEAL_TYPE_OPTIONS.map((meal) => {
            const mealItems = logsByMeal[meal.value] || []
            const mealCalories = mealItems.reduce(
              (sum, item) => sum + Number(item.calories || 0),
              0,
            )

            return (
              <section
                key={meal.value}
                className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-zinc-800/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-white">
                      {meal.label}
                    </h3>
                    <span className="text-xs text-zinc-400">
                      {mealCalories} kcal
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openAddFormForMeal(meal.value)}
                    className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    + Ekle
                  </button>
                </div>

                {mealItems.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-zinc-500">
                    Bu öğün için kayıt yok.
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-800/70">
                    {mealItems.map((item) => {
                      const isConfirming = confirmDeleteId === item.id
                      const isDeleting = deletingId === item.id

                      return (
                        <li
                          key={item.id}
                          className="px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-medium text-zinc-100 break-words">
                                {item.food_name}
                              </span>
                              {item.source === 'favorite' && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                                  Favori
                                </span>
                              )}
                              {item.source === 'ai' && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/40 text-violet-300">
                                  AI
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-zinc-400">
                              <span className="text-zinc-200 font-semibold">
                                {item.calories} kcal
                              </span>{' '}
                              · P:{formatMacro(item.protein_g)}g · K:
                              {formatMacro(item.carbs_g)}g · Y:
                              {formatMacro(item.fat_g)}g
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {isConfirming ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(item.id)}
                                  disabled={isDeleting}
                                  className="rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 px-2.5 py-1 text-xs font-semibold text-red-200 cursor-pointer"
                                >
                                  {isDeleting ? '...' : 'Onayla'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  disabled={isDeleting}
                                  className="rounded-lg bg-zinc-800 hover:bg-zinc-700 px-2 py-1 text-xs text-zinc-300 cursor-pointer"
                                >
                                  İptal
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError('')
                                  setConfirmDeleteId(item.id)
                                }}
                                className="rounded-lg bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/40 px-2.5 py-1 text-xs text-zinc-400 hover:text-red-300 transition cursor-pointer"
                              >
                                Sil
                              </button>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
