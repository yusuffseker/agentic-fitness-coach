import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import ExercisesSubTab from './ExercisesSubTab'
import TemplatesSubTab from './TemplatesSubTab'

export default function WorkoutTab() {
  const [subTab, setSubTab] = useState('templates')
  const [templates, setTemplates] = useState([])
  const [templatesStatus, setTemplatesStatus] = useState('loading')
  const [templatesError, setTemplatesError] = useState('')
  const [allExercises, setAllExercises] = useState([])

  const loadTemplates = useCallback(async (signal) => {
    setTemplatesStatus('loading')
    setTemplatesError('')

    try {
      const data = await apiFetch('/api/templates', { signal })
      setTemplates(Array.isArray(data) ? data : [])
      setTemplatesStatus('ready')
    } catch (error) {
      if (error.name === 'AbortError') return
      setTemplatesError('Şablonlar yüklenemedi. Lütfen tekrar deneyin.')
      setTemplatesStatus('error')
    }
  }, [])

  const loadAllExercises = useCallback(async (signal) => {
    try {
      const data = await apiFetch('/api/exercises', { signal })
      setAllExercises(Array.isArray(data) ? data : [])
    } catch (error) {
      if (error.name === 'AbortError') return
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadTemplates(controller.signal)
    loadAllExercises(controller.signal)
    return () => controller.abort()
  }, [loadTemplates, loadAllExercises])

  function handleLibraryChanged() {
    loadAllExercises()
    loadTemplates()
  }

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Antrenman alt sekmeleri"
        className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-900 border border-zinc-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'templates'}
          onClick={() => setSubTab('templates')}
          className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition cursor-pointer ${
            subTab === 'templates'
              ? 'bg-zinc-800 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Şablonlarım
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'exercises'}
          onClick={() => setSubTab('exercises')}
          className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition cursor-pointer ${
            subTab === 'exercises'
              ? 'bg-zinc-800 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Hareketler
        </button>
      </div>

      {subTab === 'templates' && (
        <TemplatesSubTab
          templates={templates}
          allExercises={allExercises}
          status={templatesStatus}
          errorMessage={templatesError}
          onRetry={() => loadTemplates()}
          onTemplatesChanged={() => loadTemplates()}
        />
      )}

      {subTab === 'exercises' && (
        <ExercisesSubTab onLibraryChanged={handleLibraryChanged} />
      )}
    </div>
  )
}
