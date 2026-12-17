import { useMemo, useState } from 'react'
import { apiFetch } from '../lib/api'
import { MEAL_TYPE_OPTIONS, formatMacro } from '../lib/nutritionMeta'
import { getTodayIsoDate } from '../lib/workoutDraft'

function buildEditableItems(items) {
  return (Array.isArray(items) ? items : []).map((item, idx) => ({
    key: `chat-food-${idx}-${item.food_name || 'item'}`,
    food_name: item.food_name || '',
    portion_desc: item.portion_desc || '',
    meal_type: item.meal_type || 'snack',
    calories: String(item.calories ?? 0),
    protein_g: String(item.protein_g ?? 0),
    carbs_g: String(item.carbs_g ?? 0),
    fat_g: String(item.fat_g ?? 0),
  }))
}

export default function ChatFoodConfirmCard({ parsedFood }) {
  const [items, setItems] = useState(() => buildEditableItems(parsedFood?.items))
  const [status, setStatus] = useState('pending')
  const [savedCount, setSavedCount] = useState(0)
  const [errorMessage, setErrorMessage] = useState('')

  const totals = useMemo(() => {
    return items.reduce(
      (acc, item) => ({
        calories: acc.calories + (Number(item.calories) || 0),
        protein_g: acc.protein_g + (Number(item.protein_g) || 0),
      }),
      { calories: 0, protein_g: 0 },
    )
  }, [items])

  if (status === 'dismissed') {
    return (
      <div className="mt-2 rounded-xl bg-zinc-950/70 border border-zinc-800 px-3 py-2 text-xs text-zinc-400">
        Yemek kaydı iptal edildi.
      </div>
    )
  }

  if (status === 'saved') {
    return (
      <div
        role="status"
        className="mt-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-300 flex items-center gap-2"
      >
        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
        <span>
          Günlüğe kaydedildi ({savedCount}{' '}
          {savedCount === 1 ? 'öğe' : 'öğe'}, bugün · AI)
        </span>
      </div>
    )
  }

  function handleChange(index, field, value) {
    setErrorMessage('')
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    )
  }

  function handleRemove(index) {
    setErrorMessage('')
    setItems((prev) => prev.filter((_, idx) => idx !== index))
  }

  async function handleConfirmSave() {
    setErrorMessage('')

    if (items.length === 0) {
      setErrorMessage('Kaydedilecek en az 1 yemek olmalıdır.')
      return
    }

    const todayIso = getTodayIsoDate()
    const payloads = []

    for (let idx = 0; idx < items.length; idx += 1) {
      const item = items[idx]
      const cleanedName = item.food_name.trim()
      if (!cleanedName) {
        setErrorMessage(`${idx + 1}. satır için yemek adı boş bırakılamaz.`)
        return
      }

      const parsedCalories = Math.round(Number(item.calories))
      if (
        item.calories.trim() === '' ||
        !Number.isFinite(parsedCalories) ||
        parsedCalories < 0 ||
        parsedCalories > 50000
      ) {
        setErrorMessage(`${cleanedName} için geçerli bir kalori girin.`)
        return
      }

      const parsedProtein = item.protein_g.trim() === '' ? 0 : Number(item.protein_g)
      const parsedCarbs = item.carbs_g.trim() === '' ? 0 : Number(item.carbs_g)
      const parsedFat = item.fat_g.trim() === '' ? 0 : Number(item.fat_g)

      if (
        !Number.isFinite(parsedProtein) ||
        parsedProtein < 0 ||
        !Number.isFinite(parsedCarbs) ||
        parsedCarbs < 0 ||
        !Number.isFinite(parsedFat) ||
        parsedFat < 0
      ) {
        setErrorMessage(`${cleanedName} için makro değerleri negatif olamaz.`)
        return
      }

      payloads.push({
        log_date: todayIso,
        meal_type: item.meal_type || 'snack',
        food_name: cleanedName.slice(0, 160),
        calories: parsedCalories,
        protein_g: Math.round(parsedProtein * 10) / 10,
        carbs_g: Math.round(parsedCarbs * 10) / 10,
        fat_g: Math.round(parsedFat * 10) / 10,
        source: 'ai',
      })
    }

    setStatus('saving')

    try {
      for (const payload of payloads) {
        await apiFetch('/api/nutrition/logs', {
          method: 'POST',
          body: payload,
        })
      }
      setSavedCount(payloads.length)
      setStatus('saved')
    } catch {
      setErrorMessage(
        'Günlüğe kaydedilirken bir hata oluştu. Tekrar deneyebilirsin.',
      )
      setStatus('pending')
    }
  }

  const isSaving = status === 'saving'

  return (
    <div className="mt-2.5 rounded-xl bg-zinc-950 border border-violet-500/35 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] uppercase tracking-wider font-semibold text-violet-300">
          Yemek Onay Kartı ({items.length})
        </span>
        <button
          type="button"
          onClick={() => setStatus('dismissed')}
          disabled={isSaving}
          className="text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
        >
          Vazgeç
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-zinc-400">
          Tüm satırlar çıkarıldı. İstersen yeni bir yemek mesajı yazabilirsin.
        </p>
      ) : (
        <>
          <div className="space-y-2">
            {items.map((item, idx) => (
              <div
                key={item.key}
                className="rounded-lg bg-zinc-900 border border-zinc-800 p-2.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <input
                      type="text"
                      maxLength={160}
                      value={item.food_name}
                      onChange={(event) =>
                        handleChange(idx, 'food_name', event.target.value)
                      }
                      disabled={isSaving}
                      aria-label={`${idx + 1}. yemek adı`}
                      className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2.5 py-1.5 text-xs sm:text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    {item.portion_desc && (
                      <p className="text-[11px] text-zinc-400 px-0.5">
                        {item.portion_desc}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    disabled={isSaving}
                    className="rounded-lg bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/40 px-2 py-1 text-[11px] text-zinc-400 hover:text-red-300 cursor-pointer shrink-0"
                  >
                    Çıkar
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-[10px] text-zinc-400 mb-0.5">
                      Öğün
                    </label>
                    <select
                      value={item.meal_type}
                      onChange={(event) =>
                        handleChange(idx, 'meal_type', event.target.value)
                      }
                      disabled={isSaving}
                      className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {MEAL_TYPE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-0.5">
                      Kalori
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={item.calories}
                      onChange={(event) =>
                        handleChange(idx, 'calories', event.target.value)
                      }
                      disabled={isSaving}
                      className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-0.5">
                      Protein
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      min={0}
                      value={item.protein_g}
                      onChange={(event) =>
                        handleChange(idx, 'protein_g', event.target.value)
                      }
                      disabled={isSaving}
                      className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-0.5">
                      Karb
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      min={0}
                      value={item.carbs_g}
                      onChange={(event) =>
                        handleChange(idx, 'carbs_g', event.target.value)
                      }
                      disabled={isSaving}
                      className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-0.5">
                      Yağ
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      min={0}
                      value={item.fat_g}
                      onChange={(event) =>
                        handleChange(idx, 'fat_g', event.target.value)
                      }
                      disabled={isSaving}
                      className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg bg-red-500/10 border border-red-500/40 px-2.5 py-2 text-xs text-red-300"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800">
            <span className="text-xs text-zinc-300">
              Toplam:{' '}
              <strong className="text-white">
                {Math.round(totals.calories)} kcal
              </strong>{' '}
              · {formatMacro(totals.protein_g)}g P
            </span>

            <button
              type="button"
              onClick={handleConfirmSave}
              disabled={isSaving}
              className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-zinc-950 font-bold text-xs px-3.5 py-2 transition cursor-pointer"
            >
              {isSaving ? 'Kaydediliyor...' : 'Onayla ve Günlüğe Kaydet'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
