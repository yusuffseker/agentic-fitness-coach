import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import { supabase } from '../lib/supabase'

export default function DashboardShell({ session }) {
  const [meData, setMeData] = useState(null)
  const [status, setStatus] = useState('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSigningOut, setIsSigningOut] = useState(false)

  const loadMe = useCallback(async (signal) => {
    setStatus('loading')
    setErrorMessage('')

    try {
      const data = await apiFetch('/api/me', { signal })
      setMeData(data)
      setStatus('verified')
    } catch (error) {
      if (error.name === 'AbortError') return
      setErrorMessage(
        error.status === 401
          ? 'Oturum doğrulanamadı. Lütfen çıkış yapıp tekrar giriş yapın.'
          : 'Backend profil servisine ulaşılamadı. FastAPI sunucusunun çalıştığından emin olun.',
      )
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadMe(controller.signal)
    return () => controller.abort()
  }, [loadMe])

  async function handleSignOut() {
    setIsSigningOut(true)
    try {
      await supabase.auth.signOut()
    } finally {
      setIsSigningOut(false)
    }
  }

  const displayName = meData?.profile?.display_name
  const userEmail = meData?.email || session?.user?.email || '—'
  const userId = meData?.user_id || session?.user?.id || '—'

  return (
    <div className="min-h-dvh bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="sticky top-0 z-10 bg-zinc-950/90 backdrop-blur border-b border-zinc-800">
        <div className="max-w-2xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold text-xs shrink-0">
              AF
            </span>
            <span className="font-semibold text-sm sm:text-base text-white truncate">
              Agentic Fitness Coach
            </span>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 px-3 py-1.5 text-xs sm:text-sm font-medium text-zinc-200 transition disabled:opacity-60 cursor-pointer shrink-0"
          >
            {isSigningOut ? 'Çıkış yapılıyor...' : 'Çıkış Yap'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 space-y-5">
        <section className="rounded-2xl bg-zinc-900 border border-zinc-800 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-zinc-400 font-medium">
                Aktif Hesap
              </p>
              <h1 className="text-lg font-semibold text-white mt-0.5 break-all">
                {displayName || userEmail}
              </h1>
            </div>

            {status === 'verified' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-3 py-1 text-xs font-semibold text-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                JWT + RLS Doğrulandı
              </span>
            )}

            {status === 'loading' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-800 border border-zinc-700 px-3 py-1 text-xs font-medium text-zinc-300">
                Doğrulanıyor...
              </span>
            )}

            {status === 'error' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-500/40 px-3 py-1 text-xs font-semibold text-red-300">
                Doğrulama Hatası
              </span>
            )}
          </div>

          {status === 'loading' && (
            <p className="text-sm text-zinc-400">
              FastAPI <code className="text-zinc-200">/api/me</code> üzerinden
              oturum ve profil bilgileri doğrulanıyor...
            </p>
          )}

          {status === 'error' && (
            <div className="space-y-3">
              <div
                role="alert"
                className="rounded-xl bg-red-500/10 border border-red-500/40 px-3.5 py-3 text-sm text-red-300"
              >
                {errorMessage}
              </div>
              <button
                type="button"
                onClick={() => loadMe()}
                className="rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
              >
                Tekrar Dene
              </button>
            </div>
          )}

          {status === 'verified' && (
            <dl className="grid grid-cols-1 gap-3 pt-2 border-t border-zinc-800 text-sm">
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt className="text-zinc-400">E-posta</dt>
                <dd className="text-zinc-100 font-medium break-all">
                  {userEmail}
                </dd>
              </div>

              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt className="text-zinc-400">Kullanıcı ID</dt>
                <dd className="text-zinc-200 font-mono text-xs sm:text-sm break-all">
                  {userId}
                </dd>
              </div>

              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt className="text-zinc-400">Profil Adı</dt>
                <dd className="text-zinc-100 font-medium">
                  {displayName || 'Henüz tanımlanmadı'}
                </dd>
              </div>

              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt className="text-zinc-400">Profil Kaydı</dt>
                <dd className="text-emerald-300 font-medium">
                  {meData?.profile ? 'RLS üzerinden erişildi' : 'Bulunamadı'}
                </dd>
              </div>
            </dl>
          )}
        </section>

        <section className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-5 text-center">
          <p className="text-sm font-medium text-zinc-200">
            Ana Panel Hazır
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Antrenman ve beslenme modülleri sonraki aşamada bu alana
            eklenecektir.
          </p>
        </section>
      </main>
    </div>
  )
}
