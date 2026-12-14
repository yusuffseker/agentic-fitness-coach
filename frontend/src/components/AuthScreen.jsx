import { useState } from 'react'
import { supabase } from '../lib/supabase'

function mapAuthErrorToTurkish(error) {
  const message = (error?.message || '').toLowerCase()

  if (message.includes('invalid login credentials')) {
    return 'E-posta veya şifre hatalı. Lütfen bilgilerinizi kontrol edin.'
  }
  if (message.includes('email not confirmed')) {
    return 'E-posta adresiniz henüz doğrulanmamış. Lütfen gelen kutunuzu kontrol edin.'
  }
  if (message.includes('user already registered')) {
    return 'Bu e-posta adresiyle zaten kayıtlı bir hesap var.'
  }
  if (message.includes('password should be at least')) {
    return 'Şifre en az 6 karakter uzunluğunda olmalıdır.'
  }
  if (message.includes('invalid email') || message.includes('unable to validate email')) {
    return 'Lütfen geçerli bir e-posta adresi girin.'
  }
  if (message.includes('rate limit') || message.includes('too many requests')) {
    return 'Çok fazla deneme yapıldı. Lütfen kısa bir süre bekleyip tekrar deneyin.'
  }
  if (message.includes('fetch') || message.includes('network')) {
    return 'Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edin.'
  }

  return 'İşlem sırasında bir hata oluştu. Lütfen tekrar deneyin.'
}

export default function AuthScreen() {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [infoMessage, setInfoMessage] = useState('')

  const isLogin = mode === 'login'

  function handleModeChange(nextMode) {
    setMode(nextMode)
    setErrorMessage('')
    setInfoMessage('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setInfoMessage('')

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setErrorMessage('Lütfen e-posta adresinizi girin.')
      return
    }
    if (password.length < 6) {
      setErrorMessage('Şifre en az 6 karakter olmalıdır.')
      return
    }

    setIsSubmitting(true)

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        })

        if (error) {
          setErrorMessage(mapAuthErrorToTurkish(error))
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
        })

        if (error) {
          setErrorMessage(mapAuthErrorToTurkish(error))
        } else if (!data?.session) {
          setInfoMessage(
            'Kayıt oluşturuldu. Devam etmek için e-posta adresinize gönderilen doğrulama bağlantısına tıklayın.',
          )
          setPassword('')
        }
      }
    } catch (error) {
      setErrorMessage(mapAuthErrorToTurkish(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-dvh bg-zinc-950 text-zinc-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold text-lg mb-4">
            AF
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Agentic Fitness Coach
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Kişisel antrenman ve beslenme koçunuza giriş yapın
          </p>
        </div>

        <section className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 shadow-2xl shadow-black/40">
          <div
            role="tablist"
            aria-label="Kimlik doğrulama sekmeleri"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-950 border border-zinc-800 mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isLogin}
              onClick={() => handleModeChange('login')}
              className={`py-2.5 text-sm font-semibold rounded-lg transition cursor-pointer ${
                isLogin
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Giriş Yap
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isLogin}
              onClick={() => handleModeChange('signup')}
              className={`py-2.5 text-sm font-semibold rounded-lg transition cursor-pointer ${
                !isLogin
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Kayıt Ol
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-zinc-300 mb-1.5"
              >
                E-posta
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={isSubmitting}
                placeholder="ornek@eposta.com"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-zinc-300 mb-1.5"
              >
                Şifre
              </label>
              <input
                id="password"
                type="password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                required
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSubmitting}
                placeholder="En az 6 karakter"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:opacity-60"
              />
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl bg-red-500/10 border border-red-500/40 px-3.5 py-3 text-sm text-red-300"
              >
                {errorMessage}
              </div>
            )}

            {infoMessage && (
              <div
                role="status"
                className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 px-3.5 py-3 text-sm text-emerald-300"
              >
                {infoMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 disabled:opacity-60 disabled:cursor-not-allowed text-zinc-950 font-semibold text-sm py-3 transition cursor-pointer"
            >
              {isSubmitting
                ? 'İşleniyor...'
                : isLogin
                  ? 'Giriş Yap'
                  : 'Kayıt Ol'}
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}
