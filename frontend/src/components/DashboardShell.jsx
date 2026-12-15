import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import { supabase } from '../lib/supabase'
import BottomNav from './BottomNav'
import PlaceholderTab from './PlaceholderTab'
import ProfileTab from './ProfileTab'
import SummaryTab from './SummaryTab'

const TAB_TITLES = {
  summary: 'Özet',
  workout: 'Antrenman',
  nutrition: 'Beslenme',
  profile: 'Profil',
}

export default function DashboardShell({ session }) {
  const [activeTab, setActiveTab] = useState('summary')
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
      setStatus('ready')
    } catch (error) {
      if (error.name === 'AbortError') return
      setErrorMessage(
        error.status === 401
          ? 'Oturum doğrulanamadı. Lütfen çıkış yapıp tekrar giriş yapın.'
          : 'Profil verileri alınamadı. FastAPI sunucusunun çalıştığından emin olun.',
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

  return (
    <div className="min-h-dvh bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="sticky top-0 z-10 bg-zinc-950/90 backdrop-blur border-b border-zinc-800">
        <div className="max-w-xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold text-xs shrink-0">
              AF
            </span>
            <span className="font-semibold text-sm sm:text-base text-white truncate">
              Agentic Fitness Coach
            </span>
          </div>

          <span className="text-xs font-medium text-zinc-400 shrink-0">
            {TAB_TITLES[activeTab]}
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-4 pt-5 pb-24">
        {status === 'loading' && (
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 text-center">
            <p className="text-sm text-zinc-400">Profil bilgileri yükleniyor...</p>
          </div>
        )}

        {status === 'error' && (
          <section className="rounded-2xl bg-zinc-900 border border-red-500/40 p-5 space-y-3">
            <p role="alert" className="text-sm text-red-300">
              {errorMessage}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => loadMe()}
                className="rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
              >
                Tekrar Dene
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={isSigningOut}
                className="rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-300 transition cursor-pointer"
              >
                {isSigningOut ? 'Çıkış yapılıyor...' : 'Çıkış Yap'}
              </button>
            </div>
          </section>
        )}

        {status === 'ready' && (
          <>
            {activeTab === 'summary' && (
              <SummaryTab
                meData={meData}
                session={session}
                onGoToProfile={() => setActiveTab('profile')}
              />
            )}

            {activeTab === 'workout' && (
              <PlaceholderTab
                title="Antrenman Modülü"
                description="Hareket kütüphanesi, antrenman şablonları ve set takibi bir sonraki aşamada burada yer alacak."
              />
            )}

            {activeTab === 'nutrition' && (
              <PlaceholderTab
                title="Beslenme Modülü"
                description="Doğal dil destekli öğün kaydı ve kişisel favori yemeklerin bir sonraki aşamada burada yer alacak."
              />
            )}

            {activeTab === 'profile' && (
              <ProfileTab
                meData={meData}
                session={session}
                onProfileUpdated={(updated) => setMeData(updated)}
                onSignOut={handleSignOut}
                isSigningOut={isSigningOut}
              />
            )}
          </>
        )}
      </main>

      <BottomNav activeTab={activeTab} onChangeTab={setActiveTab} />
    </div>
  )
}
