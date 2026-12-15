import { useState } from 'react'
import { apiFetch } from '../lib/api'
import TemplateEditorModal from './TemplateEditorModal'

function formatTargetSummary(exercise) {
  const hasSets =
    exercise.target_sets !== null && exercise.target_sets !== undefined
  const hasReps = Boolean(exercise.target_reps)

  if (hasSets && hasReps) return `${exercise.target_sets} × ${exercise.target_reps}`
  if (hasSets) return `${exercise.target_sets} set`
  if (hasReps) return exercise.target_reps
  return ''
}

export default function TemplatesSubTab({
  templates,
  allExercises,
  status,
  errorMessage,
  onRetry,
  onTemplatesChanged,
  onStartTemplate,
}) {
  const [editorTemplate, setEditorTemplate] = useState(null)
  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [actionError, setActionError] = useState('')

  function openCreateModal() {
    setActionError('')
    setEditorTemplate(null)
    setIsEditorOpen(true)
  }

  function openEditModal(template) {
    setActionError('')
    setEditorTemplate(template)
    setIsEditorOpen(true)
  }

  function handleSaved() {
    setIsEditorOpen(false)
    setEditorTemplate(null)
    onTemplatesChanged()
  }

  async function handleDelete(templateId) {
    setActionError('')
    setDeletingId(templateId)

    try {
      await apiFetch(`/api/templates/${templateId}`, {
        method: 'DELETE',
      })
      setConfirmDeleteId(null)
      onTemplatesChanged()
    } catch {
      setActionError('Şablon silinirken bir hata oluştu. Lütfen tekrar deneyin.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">Antrenman Şablonlarım</h2>
          <p className="text-xs text-zinc-400">
            Programlarını oluştur, düzenle ve sırala
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs px-3.5 py-2.5 transition cursor-pointer shrink-0"
        >
          + Yeni Şablon Oluştur
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl bg-red-500/10 border border-red-500/40 px-3.5 py-3 text-xs text-red-300"
        >
          {actionError}
        </div>
      )}

      {status === 'loading' && (
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 text-center">
          <p className="text-sm text-zinc-400">Şablonlar yükleniyor...</p>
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

      {status === 'ready' && templates.length === 0 && (
        <div className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-7 text-center space-y-3">
          <div>
            <p className="text-sm font-semibold text-zinc-200">
              Henüz kayıtlı şablonun yok
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              İtiş, Çekiş veya Bacak gibi antrenman şablonlarını oluşturarak
              hareketlerini düzenleyebilirsin.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs px-4 py-2.5 transition cursor-pointer"
          >
            + İlk Şablonunu Oluştur
          </button>
        </div>
      )}

      {status === 'ready' && templates.length > 0 && (
        <div className="space-y-3">
          {templates.map((template) => {
            const items = template.exercises || []
            const isConfirming = confirmDeleteId === template.id
            const isDeleting = deletingId === template.id

            return (
              <article
                key={template.id}
                className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-white break-words">
                        {template.name}
                      </h3>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-zinc-300">
                        {items.length} hareket
                      </span>
                    </div>
                    {template.notes && (
                      <p className="mt-1 text-xs text-zinc-400 whitespace-pre-line">
                        {template.notes}
                      </p>
                    )}
                  </div>
                </div>

                {items.length > 0 ? (
                  <ol className="space-y-1.5 pt-2 border-t border-zinc-800/80">
                    {items.map((item, idx) => {
                      const targetSummary = formatTargetSummary(item)
                      return (
                        <li
                          key={item.id || `${item.exercise_id}-${idx}`}
                          className="flex items-center justify-between gap-2 text-xs sm:text-sm"
                        >
                          <span className="text-zinc-200 truncate">
                            <span className="text-zinc-500 mr-1.5">
                              {idx + 1}.
                            </span>
                            {item.name || 'Hareket'}
                          </span>
                          {targetSummary && (
                            <span className="text-xs font-mono text-emerald-300 shrink-0">
                              {targetSummary}
                            </span>
                          )}
                        </li>
                      )
                    })}
                  </ol>
                ) : (
                  <p className="text-xs text-zinc-500 pt-2 border-t border-zinc-800/80">
                    Bu şablonda henüz hareket yok.
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800/80">
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDelete(template.id)}
                        disabled={isDeleting}
                        className="rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-200 transition disabled:opacity-60 cursor-pointer"
                      >
                        {isDeleting ? 'Siliniyor...' : 'Silmeyi Onayla'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        disabled={isDeleting}
                        className="rounded-lg bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 text-xs text-zinc-300 transition cursor-pointer"
                      >
                        İptal
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onStartTemplate && onStartTemplate(template)}
                        className="rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition cursor-pointer mr-auto"
                      >
                        Başlat
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(template)}
                        className="rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActionError('')
                          setConfirmDeleteId(template.id)
                        }}
                        className="rounded-lg bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/40 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-red-300 transition cursor-pointer"
                      >
                        Sil
                      </button>
                    </>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {isEditorOpen && (
        <TemplateEditorModal
          template={editorTemplate}
          allExercises={allExercises}
          onClose={() => {
            setIsEditorOpen(false)
            setEditorTemplate(null)
          }}
          onSaved={handleSaved}
        />
      )}
    </div>
  )
}
