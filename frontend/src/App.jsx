import { useEffect, useState } from 'react'
import AuthScreen from './components/AuthScreen'
import DashboardShell from './components/DashboardShell'
import { isSupabaseConfigured, supabase } from './lib/supabase'

function App() {
  const [session, setSession] = useState(null)
  const [isLoadingSession, setIsLoadingSession] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!supabase) return undefined

    let isMounted = true

    supabase.auth.getSession().then(({ data }) => {
      if (!isMounted) return
      setSession(data?.session ?? null)
      setIsLoadingSession(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return
      setSession(nextSession ?? null)
      setIsLoadingSession(false)
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  if (!isSupabaseConfigured) {
    return (
      <main className="min-h-dvh bg-zinc-950 text-zinc-100 flex items-center justify-center px-4">
        <div
          role="alert"
          className="max-w-md w-full rounded-2xl bg-zinc-900 border border-red-500/40 p-6 space-y-2"
        >
          <h1 className="text-lg font-semibold text-red-300">
            Supabase Yapılandırması Eksik
          </h1>
          <p className="text-sm text-zinc-300">
            Devam etmek için <code className="text-white">frontend/.env</code>{' '}
            dosyasına <code className="text-white">VITE_SUPABASE_URL</code> ve{' '}
            <code className="text-white">VITE_SUPABASE_ANON_KEY</code>{' '}
            değerlerini ekleyin.
          </p>
        </div>
      </main>
    )
  }

  if (isLoadingSession) {
    return (
      <main className="min-h-dvh bg-zinc-950 text-zinc-300 flex items-center justify-center px-4">
        <p className="text-sm font-medium">Oturum kontrol ediliyor...</p>
      </main>
    )
  }

  if (!session) {
    return <AuthScreen />
  }

  return <DashboardShell session={session} />
}

export default App
