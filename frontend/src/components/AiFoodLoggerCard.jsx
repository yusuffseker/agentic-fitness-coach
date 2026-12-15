import { useMemo, useState } from 'react'
import { apiFetch } from '../lib/api'
import { MEAL_TYPE_OPTIONS, formatMacro } from '../lib/nutritionMeta'

function mapAiErrorToTurkish(error) {
  if (error?.status === 429) {
    return 'AI servisi şu an yoğun (istek sınırı). Lütfen kısa bir süre sonra tekrar deneyin.'
  }
  if (error?.status === 503) {
    if (String(error?.message || '').includes('GEMINI_API_KEY')) {
      return 'Sunucuda GEMINI_API_KEY yapılandırması eksik.'
    }
    return 'AI servisi geçici olarak meşgul. Lütfen birkaç saniye sonra tekrar deneyin.'
  }
  if (error?.status === 422) {
    return 'Lütfen en az 2 karakterlik geçerli bir yemek açıklaması girin.'
  }
  if (error?.status === 401) {
    return 'Oturum doğrulanamadı. Lütfen tekrar giriş yapın.'
  }
  return 'AI makroları hesaplarken bir hata oluştu. Lütfen tekrar deneyin.'
}

function buildEditableItems(items) {
  return (Array.isArray(items) ? items : []).map((item, idx) => ({
    key: `ai-item-${Date.now()}-${idx}`,
    food_name: item.food_name || '',
    portion_desc: item.portion_desc || '',
    meal_type: item.meal_type || 'snack',
    calories: String(item.calories ?? 0),
    protein_g: String(item.protein_g ?? 0),
    carbs_g: String(item.carbs_g ?? 0),
    fat_g: String(item.fat_g ?? 0),
  }))
}

export default function AiFoodLoggerCard({ selectedDate, onLogsSaved }) {
  const [text, setText] = useState('')
  const [defaultMealType, setDefaultMealType] = useState('')
  const [isParsing, setIsParsing] = useState(false)
  const [parseError, setParseError] = useState('')

  const [hasParsedResult, setHasParsedResult] = useState(false)
  const [aiNote, setAiNote] = useState('')
  const [editableItems, setEditableItems] = useState([])
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const previewTotals = useMemo(() => {
    return editableItems.reduce(
      (acc, item) => ({
        calories: acc.calories + (Number(item.calories) || 0),
        protein_g: acc.protein_g + (Number(item.protein_g) || 0),
      }),
      { calories: 0, protein_g: 0 },
    )
  }, [editableItems])

  async function handleParse(event) {
    event.preventDefault()
    setParseError('')
    setSaveError('')

    const cleaned = text.trim()
    if (cleaned.length < 2) {
      setParseError('Lütfen ne yediğinizi kısaca yazın (en az 2 karakter).')
      return
    }
    if (cleaned.length > 500) {
      setParseError('Açıklama en fazla 500 karakter olabilir.')
      return
    }

    setIsParsing(true)

    try {
      const response = await apiFetch('/api/ai/parse-food', {
        method: 'POST',
        body: {
          text: cleaned,
          default_meal_type: defaultMealType || null,
        },
      })

      setEditableItems(buildEditableItems(response?.items))
      setAiNote(response?.note || '')
      setHasParsedResult(true)
    } catch (error) {
      setParseError(mapAiErrorToTurkish(error))
    } finally {
      setIsParsing(false)
    }
  }

  function handleItemChange(index, field, value) {
    setSaveError('')
    setEditableItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    )
  }

  function handleRemoveItem(index) {
    setSaveError('')
    setEditableItems((prev) => prev.filter((_, idx) => idx !== index))
  }

  function handleDismissReview() {
    setHasParsedResult(false)
    setEditableItems([])
    setAiNote('')
    setSaveError('')
  }

  async function handleConfirmSave() {
    setSaveError('')

    if (editableItems.length === 0) {
      setSaveError('Kaydedilecek en az 1 yemek olmalıdır.')
      return
    }

    const validatedPayloads = []
    for (let idx = 0; idx < editableItems.length; idx += 1) {
      const item = editableItems[idx]
      const cleanedName = item.food_name.trim()
      if (!cleanedName) {
        setSaveError(`${idx + 1}. satır için yemek adı boş bırakılamaz.`)
        return
      }

      const parsedCalories = Math.round(Number(item.calories))
      if (
        item.calories.trim() === '' ||
        !Number.isFinite(parsedCalories) ||
        parsedCalories < 0 ||
        parsedCalories > 50000
      ) {
        setSaveError(`${cleanedName} için geçerli bir kalori değeri girin.`)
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
        setSaveError(`${cleanedName} için makro değerleri negatif olamaz.`)
        return
      }

      validatedPayloads.push({
        log_date: selectedDate,
        meal_type: item.meal_type || 'snack',
        food_name: cleanedName.slice(0, 160),
        calories: parsedCalories,
        protein_g: Math.round(parsedProtein * 10) / 10,
        carbs_g: Math.round(parsedCarbs * 10) / 10,
        fat_g: Math.round(parsedFat * 10) / 10,
        source: 'ai',
      })
    }

    setIsSaving(true)

    try {
      for (const payload of validatedPayloads) {
        await apiFetch('/api/nutrition/logs', {
          method: 'POST',
          body: payload,
        })
      }

      const savedCount = validatedPayloads.length
      setText('')
      setHasParsedResult(false)
      setEditableItems([])
      setAiNote('')
      if (onLogsSaved) onLogsSaved(savedCount)
    } catch {
      setSaveError(
        'Öğünler kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="rounded-2xl bg-zinc-900 border border-violet-500/35 p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-white">AI ile Hızlı Ekle</h2>
          <p className="text-xs text-zinc-400">
            Ne yediğini doğal dilde yaz, onaylayarak günlüğe kaydet
          </p>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/40 text-violet-300 shrink-0">
          AI
        </span>
      </div>

      <form onSubmit={handleParse} className="space-y-3" noValidate>
        <textarea
          rows={2}
          maxLength={500}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setParseError('')
          }}
          disabled={isParsing || isSaving}
          placeholder="Örn: Sabah 3 yumurta, 100g lor peyniri ve 2 dilim tam buğday ekmeği yedim"
          aria-label="AI yemek açıklaması"
          className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-violet-500 resize-none disabled:opacity-60"
        />

        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={defaultMealType}
            onChange={(event) => setDefaultMealType(event.target.value)}
            disabled={isParsing || isSaving}
            aria-label="Varsayılan öğün"
            className="sm:w-44 rounded-xl bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-xs sm:text-sm text-zinc-200 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-60"
          >
            <option value="">Öğün: Otomatik</option>
            {MEAL_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                Varsayılan: {option.label}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={isParsing || isSaving}
            className="flex-1 rounded-xl bg-violet-500 hover:bg-violet-400 active:bg-violet-600 disabled:opacity-60 disabled:cursor-not-allowed text-zinc-950 font-bold text-xs sm:text-sm py-2.5 px-4 transition cursor-pointer"
          >
            {isParsing ? 'Hesaplanıyor...' : 'Makroları Hesapla'}
          </button>
        </div>
      </form>

      {isParsing && (
        <div
          role="status"
          className="rounded-xl bg-violet-500/10 border border-violet-500/30 px-3.5 py-2.5 text-xs text-violet-200"
        >
          AI porsiyon ve makroları hesaplıyor...
        </div>
      )}

      {parseError && (
        <div
          role="alert"
          className="rounded-xl bg-red-500/10 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-300"
        >
          {parseError}
        </div>
      )}

      {hasParsedResult && (
        <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs uppercase tracking-wider font-semibold text-zinc-300">
              Onay Kartı ({editableItems.length} öğe)
            </h3>
            <button
              type="button"
              onClick={handleDismissReview}
              disabled={isSaving}
              className="text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
            >
              Kapat
            </button>
          </div>

          {aiNote && (
            <p className="rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs text-zinc-300">
              <span className="font-semibold text-violet-300">AI Notu: </span>
              {aiNote}
            </p>
          )}

          {editableItems.length === 0 ? (
            <p className="text-xs text-zinc-400 py-1">
              Algılanan yemek bulunamadı. Açıklamayı düzenleyip tekrar
              deneyebilirsin.
            </p>
          ) : (
            <>
              <div className="space-y-2.5">
                {editableItems.map((item, idx) => (
                  <div
                    key={item.key}
                    className="rounded-xl bg-zinc-900 border border-zinc-800 p-3 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0 space-y-1">
                        <input
                          type="text"
                          maxLength={160}
                          value={item.food_name}
                          onChange={(event) =>
                            handleItemChange(idx, 'food_name', event.target.value)
                          }
                          disabled={isSaving}
                          aria-label={`${idx + 1}. yemek adı`}
                          className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2.5 py-1.5 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                        {item.portion_desc && (
                          <p className="text-[11px] text-zinc-400 px-0.5">
                            Tahmini porsiyon: {item.portion_desc}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        disabled={isSaving}
                        className="rounded-lg bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/40 px-2.5 py-1.5 text-xs text-zinc-400 hover:text-red-300 transition cursor-pointer shrink-0"
                      >
                        Çıkar
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      <div className="col-span-2 sm:col-span-1">
                        <label className="block text-[10px] text-zinc-400 mb-0.5">
                          Öğün
                        </label>
                        <select
                          value={item.meal_type}
                          onChange={(event) =>
                            handleItemChange(idx, 'meal_type', event.target.value)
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
                            handleItemChange(idx, 'calories', event.target.value)
                          }
                          disabled={isSaving}
                          className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-zinc-400 mb-0.5">
                          Protein (g)
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.1"
                          min={0}
                          value={item.protein_g}
                          onChange={(event) =>
                            handleItemChange(idx, 'protein_g', event.target.value)
                          }
                          disabled={isSaving}
                          className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-zinc-400 mb-0.5">
                          Karb (g)
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.1"
                          min={0}
                          value={item.carbs_g}
                          onChange={(event) =>
                            handleItemChange(idx, 'carbs_g', event.target.value)
                          }
                          disabled={isSaving}
                          className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-zinc-400 mb-0.5">
                          Yağ (g)
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.1"
                          min={0}
                          value={item.fat_g}
                          onChange={(event) =>
                            handleItemChange(idx, 'fat_g', event.target.value)
                          }
                          disabled={isSaving}
                          className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {saveError && (
                <div
                  role="alert"
                  className="rounded-lg bg-red-500/10 border border-red-500/40 px-3 py-2 text-xs text-red-300"
                >
                  {saveError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800">
                <span className="text-xs text-zinc-300">
                  Toplam:{' '}
                  <strong className="text-white">
                    {Math.round(previewTotals.calories)} kcal
                  </strong>{' '}
                  · {formatMacro(previewTotals.protein_g)}g P
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDismissReview}
                    disabled={isSaving}
                    className="rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 transition cursor-pointer"
                  >
                    İptal
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSave}
                    disabled={isSaving}
                    className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-zinc-950 font-bold text-xs px-4 py-2 transition cursor-pointer"
                  >
                    {isSaving
                      ? 'Kaydediliyor...'
                      : 'Onayla ve Günlüğe Kaydet'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  )
}
