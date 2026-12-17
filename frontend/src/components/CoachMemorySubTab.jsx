import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import { formatTurkishDate } from '../lib/workoutDraft'
import SafeMarkdown from './SafeMarkdown'

function formatPeriodRange(memory) {
  if (memory?.period_start && memory?.period_end) {
    return `${formatTurkishDate(memory.period_start)} – ${formatTurkishDate(memory.period_end)}`
  }
  if (memory?.created_at) {
    return formatTurkishDate(String(memory.created_at).slice(0, 10))
  }
  return 'Haftalık Özet'
}

function mapMemoryErrorToTurkish(error) {
  if (error?.status === 429) {
    return 'AI servisi şu an yoğun (istek sınırı). Lütfen kısa bir süre sonra tekrar dene.'
  }
  if (error?.status === 503) {
    if (String(error?.message || '').includes('GEMINI_API_KEY')) {
      return 'Sunucuda GEMINI_API_KEY yapılandırması eksik.'
    }
    return 'AI servisi geçici olarak meşgul. Lütfen birkaç saniye sonra tekrar dene.'
  }
  if (error?.status === 401) {
    return 'Oturum doğrulanamadı. Lütfen çıkış yapıp tekrar giriş yap.'
  }
  return 'Haftalık özet oluşturulurken bir hata oluştu. Lütfen tekrar dene.'
}

export default function CoachMemorySubTab() {
  const [memories, setMemories] = useState([])
  const [status, setStatus] = useState('loading')
  const [loadError, setLoadError] = useState('')

  const [isGenerating, setIsGenerating] = useState(false)
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [expandedIds, setExpandedIds] = useState({})
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)

  const loadMemories = useCallback(async (signal) => {
    setStatus('loading')
    setLoadError('')

    try {
      const data = await apiFetch('/api/ai/memories', { signal })
      setMemories(Array.isArray(data?.items) ? data.items : [])
      setStatus('ready')
    } catch (error) {
      if (error.name === 'AbortError') return
      setLoadError('Hafıza özetleri yüklenemedi. Lütfen tekrar dene.')
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadMemories(controller.signal)
    return () => controller.abort()
  }, [loadMemories])

  async function handleGenerate() {
    setActionError('')
    setSuccessMessage('')
    setIsGenerating(true)

    try {
      await apiFetch('/api/ai/memories/generate', { method: 'POST' })
      setSuccessMessage('Yeni haftalık hafıza özeti oluşturuldu ve aktif edildi.')
      await loadMemories()
    } catch (error) {
      setActionError(mapMemoryErrorToTurkish(error))
    } finally {
      setIsGenerating(false)
    }
  }

  async function handleDelete(memoryId) {
    setActionError('')
    setDeletingId(memoryId)

    try {
      await apiFetch(`/api/ai/memories/${memoryId}`, { method: 'DELETE' })
      setConfirmDeleteId(null)
      setMemories((prev) => prev.filter((item) => item.id !== memoryId))
    } catch {
      setActionError('Hafıza özeti silinirken bir hata oluştu.')
    } finally {
      setDeletingId(null)
    }
  }

  function toggleExpand(memoryId) {
    setExpandedIds((prev) => ({
      ...prev,
      [memoryId]: !prev[memoryId],
    }))
  }

  const activeMemory = memories.find((item) => item.is_active) || null
  const archivedMemories = memories.filter((item) => !item.is_active)

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3.5">
        <div>
          <h2 className="text-base font-bold text-white">Haftalık Hafıza</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Koç, her sohbette aktif haftalık özetini uzun vadeli hafıza olarak
            kullanır.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={isGenerating}
          className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 disabled:opacity-60 disabled:cursor-not-allowed text-zinc-950 font-bold text-xs sm:text-sm py-3 px-4 transition cursor-pointer"
        >
          {isGenerating ? 'Özet Oluşturuluyor...' : 'Haftalık Özet Oluştur'}
        </button>

        {isGenerating && (
          <div
            role="status"
            className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 px-3.5 py-2.5 text-xs text-emerald-200 flex items-center gap-2"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span>
              Son 7 günün antrenman ve beslenme verileri özetleniyor...
            </span>
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-300 flex items-center justify-between gap-2"
          >
            <span>{successMessage}</span>
            <button
              type="button"
              onClick={() => setSuccessMessage('')}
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
      </section>

      {status === 'loading' && (
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 text-center">
          <p className="text-sm text-zinc-400">Hafıza özetleri yükleniyor...</p>
        </div>
      )}

      {status === 'error' && (
        <div className="rounded-2xl bg-zinc-900 border border-red-500/40 p-5 space-y-3">
          <p role="alert" className="text-sm text-red-300">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => loadMemories()}
            className="rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
          >
            Tekrar Dene
          </button>
        </div>
      )}

      {status === 'ready' && !activeMemory && archivedMemories.length === 0 && (
        <section className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-7 text-center space-y-2">
          <p className="text-sm font-semibold text-zinc-200">
            Henüz haftalık hafıza özeti yok
          </p>
          <p className="text-xs text-zinc-400">
            Yukarıdaki &ldquo;Haftalık Özet Oluştur&rdquo; butonuna basarak son
            7 gününün özetini çıkarabilirsin.
          </p>
        </section>
      )}

      {status === 'ready' && activeMemory && (
        <article className="rounded-2xl bg-zinc-900 border border-emerald-500/40 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-800">
            <div>
              <p className="text-xs font-semibold text-zinc-300">
                {formatPeriodRange(activeMemory)}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Aktif
            </span>
          </div>

          <SafeMarkdown content={activeMemory.summary_markdown} />

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-800">
            {confirmDeleteId === activeMemory.id ? (
              <>
                <button
                  type="button"
                  onClick={() => handleDelete(activeMemory.id)}
                  disabled={deletingId === activeMemory.id}
                  className="rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-200 cursor-pointer"
                >
                  {deletingId === activeMemory.id ? 'Siliniyor...' : 'Onayla'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  disabled={deletingId === activeMemory.id}
                  className="rounded-lg bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 text-xs text-zinc-300 cursor-pointer"
                >
                  İptal
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(activeMemory.id)}
                className="rounded-lg bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/40 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-red-300 transition cursor-pointer"
              >
                Özeti Sil
              </button>
            )}
          </div>
        </article>
      )}

      {status === 'ready' && archivedMemories.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-xs uppercase tracking-wider font-semibold text-zinc-400 px-0.5">
            Geçmiş Özetler ({archivedMemories.length})
          </h3>

          <div className="space-y-2.5">
            {archivedMemories.map((memory) => {
              const isExpanded = Boolean(expandedIds[memory.id])
              const isConfirming = confirmDeleteId === memory.id
              const isDeleting = deletingId === memory.id

              return (
                <article
                  key={memory.id}
                  className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleExpand(memory.id)}
                    aria-expanded={isExpanded}
                    className="w-full text-left px-4 py-3.5 hover:bg-zinc-800/50 flex items-center justify-between gap-3 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-100 truncate">
                        {formatPeriodRange(memory)}
                      </p>
                      <p className="text-[11px] text-zinc-400">Arşivlenmiş özet</p>
                    </div>
                    <span className="text-xs font-medium text-zinc-400 shrink-0">
                      {isExpanded ? 'Gizle ▲' : 'Göster ▼'}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-3 border-t border-zinc-800 space-y-4">
                      <SafeMarkdown content={memory.summary_markdown} />

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
                        {isConfirming ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDelete(memory.id)}
                              disabled={isDeleting}
                              className="rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-200 cursor-pointer"
                            >
                              {isDeleting ? 'Siliniyor...' : 'Onayla'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={isDeleting}
                              className="rounded-lg bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 text-xs text-zinc-300 cursor-pointer"
                            >
                              İptal
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(memory.id)}
                            className="rounded-lg bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/40 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-red-300 transition cursor-pointer"
                          >
                            Sil
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
