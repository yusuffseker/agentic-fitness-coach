import { useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import { GOAL_OPTIONS } from '../lib/profileMeta'

function buildFormState(profile) {
  return {
    display_name: profile?.display_name ?? '',
    height_cm:
      profile?.height_cm !== null && profile?.height_cm !== undefined
        ? String(profile.height_cm)
        : '',
    weight_kg:
      profile?.weight_kg !== null && profile?.weight_kg !== undefined
        ? String(profile.weight_kg)
        : '',
    goal: profile?.goal ?? '',
    daily_calorie_target:
      profile?.daily_calorie_target !== null &&
      profile?.daily_calorie_target !== undefined
        ? String(profile.daily_calorie_target)
        : '',
    daily_protein_target:
      profile?.daily_protein_target !== null &&
      profile?.daily_protein_target !== undefined
        ? String(profile.daily_protein_target)
        : '',
  }
}

export default function ProfileTab({
  meData,
  session,
  onProfileUpdated,
  onSignOut,
  isSigningOut,
}) {
  const [form, setForm] = useState(() => buildFormState(meData?.profile))
  const [isSaving, setIsSaving] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    setForm(buildFormState(meData?.profile))
  }, [meData?.profile])

  const userEmail = meData?.email || session?.user?.email || '—'

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
    setSuccessMessage('')
    setErrorMessage('')
  }

  function buildValidatedPayload() {
    const cleanedName = form.display_name.trim()
    if (cleanedName.length > 80) {
      return { error: 'Görünen ad en fazla 80 karakter olabilir.' }
    }

    let heightCm = null
    if (form.height_cm.trim() !== '') {
      const parsed = Number(form.height_cm)
      if (!Number.isFinite(parsed) || parsed < 100 || parsed > 250) {
        return { error: 'Boy değeri 100 ile 250 cm arasında olmalıdır.' }
      }
      heightCm = parsed
    }

    let weightKg = null
    if (form.weight_kg.trim() !== '') {
      const parsed = Number(form.weight_kg)
      if (!Number.isFinite(parsed) || parsed < 30 || parsed > 300) {
        return { error: 'Kilo değeri 30 ile 300 kg arasında olmalıdır.' }
      }
      weightKg = parsed
    }

    let dailyCalorieTarget = null
    if (form.daily_calorie_target.trim() !== '') {
      const parsed = Number(form.daily_calorie_target)
      if (!Number.isInteger(parsed) || parsed < 800 || parsed > 6000) {
        return {
          error:
            'Günlük kalori hedefi 800 ile 6000 kcal arasında bir tam sayı olmalıdır.',
        }
      }
      dailyCalorieTarget = parsed
    }

    let dailyProteinTarget = null
    if (form.daily_protein_target.trim() !== '') {
      const parsed = Number(form.daily_protein_target)
      if (!Number.isInteger(parsed) || parsed < 30 || parsed > 400) {
        return {
          error:
            'Günlük protein hedefi 30 ile 400 g arasında bir tam sayı olmalıdır.',
        }
      }
      dailyProteinTarget = parsed
    }

    return {
      payload: {
        display_name: cleanedName || null,
        height_cm: heightCm,
        weight_kg: weightKg,
        goal: form.goal || null,
        daily_calorie_target: dailyCalorieTarget,
        daily_protein_target: dailyProteinTarget,
      },
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSuccessMessage('')
    setErrorMessage('')

    const { payload, error: validationError } = buildValidatedPayload()
    if (validationError) {
      setErrorMessage(validationError)
      return
    }

    setIsSaving(true)

    try {
      const updated = await apiFetch('/api/me', {
        method: 'PUT',
        body: payload,
      })
      onProfileUpdated(updated)
      setSuccessMessage('Profil bilgileriniz kaydedildi.')
    } catch (error) {
      if (error.status === 422) {
        setErrorMessage(
          'Girilen bilgiler geçersiz. Lütfen sayısal aralıkları kontrol edin.',
        )
      } else if (error.status === 401) {
        setErrorMessage(
          'Oturum süreniz dolmuş olabilir. Lütfen çıkış yapıp tekrar giriş yapın.',
        )
      } else {
        setErrorMessage(
          'Profil kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.',
        )
      }
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-zinc-900 border border-zinc-800 p-5">
        <div className="mb-5">
          <h1 className="text-lg font-bold text-white">Profil ve Hedefler</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Ölçümlerini ve günlük beslenme hedeflerini buradan güncelleyebilirsin.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="display_name"
              className="block text-sm font-medium text-zinc-300 mb-1.5"
            >
              Görünen Ad
            </label>
            <input
              id="display_name"
              type="text"
              maxLength={80}
              value={form.display_name}
              onChange={(event) =>
                handleChange('display_name', event.target.value)
              }
              disabled={isSaving}
              placeholder="Örn. Yusuf"
              className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:opacity-60"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="height_cm"
                className="block text-sm font-medium text-zinc-300 mb-1.5"
              >
                Boy (cm)
              </label>
              <input
                id="height_cm"
                type="number"
                inputMode="decimal"
                step="0.5"
                min={100}
                max={250}
                value={form.height_cm}
                onChange={(event) =>
                  handleChange('height_cm', event.target.value)
                }
                disabled={isSaving}
                placeholder="178"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="weight_kg"
                className="block text-sm font-medium text-zinc-300 mb-1.5"
              >
                Kilo (kg)
              </label>
              <input
                id="weight_kg"
                type="number"
                inputMode="decimal"
                step="0.1"
                min={30}
                max={300}
                value={form.weight_kg}
                onChange={(event) =>
                  handleChange('weight_kg', event.target.value)
                }
                disabled={isSaving}
                placeholder="76.5"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="goal"
              className="block text-sm font-medium text-zinc-300 mb-1.5"
            >
              Hedef
            </label>
            <select
              id="goal"
              value={form.goal}
              onChange={(event) => handleChange('goal', event.target.value)}
              disabled={isSaving}
              className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:opacity-60"
            >
              <option value="">Hedef seçin</option>
              {GOAL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="daily_calorie_target"
                className="block text-sm font-medium text-zinc-300 mb-1.5"
              >
                Günlük Kalori Hedefi (kcal)
              </label>
              <input
                id="daily_calorie_target"
                type="number"
                inputMode="numeric"
                step="10"
                min={800}
                max={6000}
                value={form.daily_calorie_target}
                onChange={(event) =>
                  handleChange('daily_calorie_target', event.target.value)
                }
                disabled={isSaving}
                placeholder="2200"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="daily_protein_target"
                className="block text-sm font-medium text-zinc-300 mb-1.5"
              >
                Günlük Protein Hedefi (g)
              </label>
              <input
                id="daily_protein_target"
                type="number"
                inputMode="numeric"
                step="1"
                min={30}
                max={400}
                value={form.daily_protein_target}
                onChange={(event) =>
                  handleChange('daily_protein_target', event.target.value)
                }
                disabled={isSaving}
                placeholder="150"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:opacity-60"
              />
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl bg-red-500/10 border border-red-500/40 px-3.5 py-3 text-sm text-red-300"
            >
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 px-3.5 py-3 text-sm text-emerald-300"
            >
              {successMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 disabled:opacity-60 disabled:cursor-not-allowed text-zinc-950 font-semibold text-sm py-3 transition cursor-pointer"
          >
            {isSaving ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
        </form>
      </section>

      <section className="rounded-2xl bg-zinc-900 border border-zinc-800 p-5 space-y-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-zinc-400 font-medium">
            Hesap
          </p>
          <p className="mt-1 text-sm text-zinc-100 font-medium break-all">
            {userEmail}
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          disabled={isSigningOut}
          className="w-full rounded-xl bg-zinc-950 hover:bg-red-500/10 border border-zinc-700 hover:border-red-500/40 px-4 py-2.5 text-sm font-semibold text-zinc-200 hover:text-red-300 transition disabled:opacity-60 cursor-pointer"
        >
          {isSigningOut ? 'Çıkış yapılıyor...' : 'Çıkış Yap'}
        </button>
      </section>
    </div>
  )
}
