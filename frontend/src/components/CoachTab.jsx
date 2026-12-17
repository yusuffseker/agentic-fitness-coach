import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch } from '../lib/api'
import ChatFoodConfirmCard from './ChatFoodConfirmCard'
import CoachMemorySubTab from './CoachMemorySubTab'

const STARTER_PROMPTS = [
  'Bugünkü kalori ve protein durumum nasıl?',
  'Son antrenmanımı analiz et, neye dikkat etmeliyim?',
  'Öğlen 1 tabak tavuklu pilav ve 1 ayran içtim, kaydet',
]

const TOOL_LABELS = {
  get_user_profile: 'Profil',
  get_recent_nutrition: 'Beslenme',
  get_recent_workouts: 'Antrenman',
  get_active_athlete_memory: 'Haftalık Hafıza',
}

function formatToolsUsed(toolsUsed) {
  if (!Array.isArray(toolsUsed) || toolsUsed.length === 0) return ''
  const labels = toolsUsed
    .map((name) => TOOL_LABELS[name] || name)
    .filter(Boolean)
  return labels.join(', ')
}

function mapChatErrorToTurkish(error) {
  if (error?.status === 429) {
    return 'AI koç servisi şu an yoğun (istek sınırı). Lütfen kısa bir süre sonra tekrar dene.'
  }
  if (error?.status === 503) {
    if (String(error?.message || '').includes('GEMINI_API_KEY')) {
      return 'Sunucuda GEMINI_API_KEY yapılandırması eksik.'
    }
    return 'AI koç servisi geçici olarak meşgul. Lütfen birkaç saniye sonra tekrar dene.'
  }
  if (error?.status === 401) {
    return 'Oturum doğrulanamadı. Lütfen çıkış yapıp tekrar giriş yap.'
  }
  if (error?.status === 422) {
    return 'Mesaj çok kısa veya çok uzun. Lütfen kontrol edip tekrar gönder.'
  }
  return 'Koç yanıtı alınırken bir hata oluştu. Lütfen tekrar dene.'
}

export default function CoachTab() {
  const [subTab, setSubTab] = useState('chat')

  const [messages, setMessages] = useState([])
  const [historyStatus, setHistoryStatus] = useState('loading')
  const [historyError, setHistoryError] = useState('')

  const [inputText, setInputText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [sendError, setSendError] = useState('')

  const [confirmClear, setConfirmClear] = useState(false)
  const [isClearing, setIsClearing] = useState(false)

  const bottomAnchorRef = useRef(null)

  const loadHistory = useCallback(async (signal) => {
    setHistoryStatus('loading')
    setHistoryError('')

    try {
      const data = await apiFetch('/api/ai/chat/history', { signal })
      setMessages(Array.isArray(data) ? data : [])
      setHistoryStatus('ready')
    } catch (error) {
      if (error.name === 'AbortError') return
      setHistoryError('Sohbet geçmişi yüklenemedi. Lütfen tekrar dene.')
      setHistoryStatus('error')
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadHistory(controller.signal)
    return () => controller.abort()
  }, [loadHistory])

  useEffect(() => {
    if (subTab === 'chat') {
      bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isSending, subTab])

  async function submitMessage(rawText) {
    const cleaned = rawText.trim()
    if (!cleaned || isSending) return

    setSendError('')
    setConfirmClear(false)
    setInputText('')

    const optimisticId = `temp-user-${Date.now()}`
    const optimisticUserMsg = {
      id: optimisticId,
      role: 'user',
      content: cleaned,
      created_at: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, optimisticUserMsg])
    setIsSending(true)

    try {
      const response = await apiFetch('/api/ai/chat', {
        method: 'POST',
        body: { message: cleaned },
      })

      const confirmedUser = response?.user_message || optimisticUserMsg
      const assistantMsg = {
        ...(response?.assistant_message || {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: '',
        }),
        intent: response?.intent,
        tools_used: response?.tools_used || [],
        parsed_food: response?.parsed_food || null,
      }

      setMessages((prev) => [
        ...prev.filter((item) => item.id !== optimisticId),
        confirmedUser,
        assistantMsg,
      ])
    } catch (error) {
      setMessages((prev) => prev.filter((item) => item.id !== optimisticId))
      setInputText(cleaned)
      setSendError(mapChatErrorToTurkish(error))
    } finally {
      setIsSending(false)
    }
  }

  function handleFormSubmit(event) {
    event.preventDefault()
    submitMessage(inputText)
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submitMessage(inputText)
    }
  }

  async function handleClearHistory() {
    setIsClearing(true)
    setSendError('')

    try {
      await apiFetch('/api/ai/chat/history', { method: 'DELETE' })
      setMessages([])
      setConfirmClear(false)
    } catch {
      setSendError('Sohbet geçmişi temizlenirken bir hata oluştu.')
    } finally {
      setIsClearing(false)
    }
  }

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Koç alt sekmeleri"
        className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-900 border border-zinc-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'chat'}
          onClick={() => setSubTab('chat')}
          className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition cursor-pointer ${
            subTab === 'chat'
              ? 'bg-zinc-800 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Sohbet
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'memory'}
          onClick={() => setSubTab('memory')}
          className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition cursor-pointer ${
            subTab === 'memory'
              ? 'bg-zinc-800 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Hafıza
        </button>
      </div>

      {subTab === 'memory' ? (
        <CoachMemorySubTab />
      ) : (
        <div className="flex flex-col space-y-4 pb-24">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-base font-bold text-white">AI Koç</h1>
              <p className="text-xs text-zinc-400">
                Antrenman, beslenme analizi ve hızlı yemek kaydı
              </p>
            </div>

            {messages.length > 0 && (
              <div className="flex items-center gap-1.5 shrink-0">
                {confirmClear ? (
                  <>
                    <button
                      type="button"
                      onClick={handleClearHistory}
                      disabled={isClearing}
                      className="rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 px-2.5 py-1.5 text-xs font-semibold text-red-200 transition cursor-pointer"
                    >
                      {isClearing ? 'Siliniyor...' : 'Onayla'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      disabled={isClearing}
                      className="rounded-lg bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 transition cursor-pointer"
                    >
                      İptal
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    disabled={isSending}
                    className="rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-300 transition cursor-pointer"
                  >
                    Sohbeti Temizle
                  </button>
                )}
              </div>
            )}
          </div>

          {historyStatus === 'loading' && (
            <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 text-center">
              <p className="text-sm text-zinc-400">
                Sohbet geçmişi yükleniyor...
              </p>
            </div>
          )}

          {historyStatus === 'error' && (
            <div className="rounded-2xl bg-zinc-900 border border-red-500/40 p-5 space-y-3">
              <p role="alert" className="text-sm text-red-300">
                {historyError}
              </p>
              <button
                type="button"
                onClick={() => loadHistory()}
                className="rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
              >
                Tekrar Dene
              </button>
            </div>
          )}

          {historyStatus === 'ready' && messages.length === 0 && !isSending && (
            <section className="rounded-2xl bg-zinc-900/70 border border-zinc-800 p-5 space-y-4">
              <div className="text-center space-y-1">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold text-sm">
                  AI
                </span>
                <h2 className="text-sm font-bold text-white pt-1">
                  Koçunla sohbete başla
                </h2>
                <p className="text-xs text-zinc-400">
                  Profilini, beslenme günlüğünü, son antrenmanlarını ve haftalık
                  hafızanı inceleyerek kişisel geri bildirim verebilirim.
                </p>
              </div>

              <div className="space-y-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => submitMessage(prompt)}
                    className="w-full text-left rounded-xl bg-zinc-950 hover:bg-zinc-800/80 border border-zinc-800 hover:border-emerald-500/40 px-3.5 py-3 text-xs sm:text-sm text-zinc-200 transition cursor-pointer flex items-center justify-between gap-2"
                  >
                    <span>{prompt}</span>
                    <span className="text-emerald-400 font-semibold shrink-0">
                      →
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {historyStatus === 'ready' && (messages.length > 0 || isSending) && (
            <div className="space-y-3" aria-live="polite">
              {messages.map((msg) => {
                const isUser = msg.role === 'user'
                const toolsSummary = formatToolsUsed(msg.tools_used)
                const hasParsedFood =
                  !isUser &&
                  Array.isArray(msg.parsed_food?.items) &&
                  msg.parsed_food.items.length > 0

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isUser ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[90%] sm:max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                        isUser
                          ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-50 rounded-br-md'
                          : 'bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-bl-md'
                      }`}
                    >
                      {msg.content}
                    </div>

                    {!isUser && toolsSummary && (
                      <p className="mt-1 px-1 text-[11px] text-zinc-400">
                        Kontrol edilen veriler: {toolsSummary}
                      </p>
                    )}

                    {hasParsedFood && (
                      <div className="w-full max-w-full sm:max-w-[92%]">
                        <ChatFoodConfirmCard parsedFood={msg.parsed_food} />
                      </div>
                    )}
                  </div>
                )
              })}

              {isSending && (
                <div className="flex justify-start">
                  <div
                    role="status"
                    className="rounded-2xl rounded-bl-md bg-zinc-900 border border-zinc-800 px-4 py-3 text-xs sm:text-sm text-zinc-300 flex items-center gap-2"
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Koç verilerini inceliyor...</span>
                  </div>
                </div>
              )}

              <div ref={bottomAnchorRef} />
            </div>
          )}

          {sendError && (
            <div
              role="alert"
              className="rounded-xl bg-red-500/10 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-300 flex items-center justify-between gap-2"
            >
              <span>{sendError}</span>
              <button
                type="button"
                onClick={() => setSendError('')}
                className="text-red-200 hover:text-white font-semibold cursor-pointer shrink-0"
              >
                Kapat
              </button>
            </div>
          )}

          <div className="fixed bottom-16 inset-x-0 z-10 bg-zinc-950/95 backdrop-blur border-t border-zinc-800/80 px-4 py-2.5">
            <form
              onSubmit={handleFormSubmit}
              className="max-w-xl mx-auto flex items-end gap-2"
            >
              <textarea
                rows={1}
                maxLength={1500}
                value={inputText}
                onChange={(event) => setInputText(event.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isSending || historyStatus !== 'ready'}
                placeholder="Koçuna sor veya yediğini yaz..."
                aria-label="Koça mesaj yaz"
                className="flex-1 rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none max-h-28 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={
                  isSending || !inputText.trim() || historyStatus !== 'ready'
                }
                className="rounded-xl bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed text-zinc-950 font-bold text-xs sm:text-sm px-4 py-2.5 transition cursor-pointer shrink-0"
              >
                Gönder
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
