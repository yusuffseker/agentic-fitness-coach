import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import {
  clearWorkoutDraft,
  createDraftFromTemplate,
  createEmptyDraft,
  loadWorkoutDraft,
  saveWorkoutDraft,
} from '../lib/workoutDraft'
import ActiveWorkoutView from './ActiveWorkoutView'
import ExercisesSubTab from './ExercisesSubTab'
import TemplatesSubTab from './TemplatesSubTab'
import WorkoutsHistorySubTab from './WorkoutsHistorySubTab'

export default function WorkoutTab() {
  const [subTab, setSubTab] = useState('workouts')
  const [workouts, setWorkouts] = useState([])
  const [workoutsStatus, setWorkoutsStatus] = useState('loading')
  const [workoutsError, setWorkoutsError] = useState('')
  const [workoutSuccessMessage, setWorkoutSuccessMessage] = useState('')

  const [templates, setTemplates] = useState([])
  const [templatesStatus, setTemplatesStatus] = useState('loading')
  const [templatesError, setTemplatesError] = useState('')
  const [allExercises, setAllExercises] = useState([])

  const [activeDraft, setActiveDraft] = useState(() => loadWorkoutDraft())

  const loadWorkouts = useCallback(async (signal) => {
    setWorkoutsStatus('loading')
    setWorkoutsError('')

    try {
      const data = await apiFetch('/api/workouts', { signal })
      setWorkouts(Array.isArray(data) ? data : [])
      setWorkoutsStatus('ready')
    } catch (error) {
      if (error.name === 'AbortError') return
      setWorkoutsError('Antrenman geçmişi yüklenemedi. Lütfen tekrar deneyin.')
      setWorkoutsStatus('error')
    }
  }, [])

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
    loadWorkouts(controller.signal)
    loadTemplates(controller.signal)
    loadAllExercises(controller.signal)
    return () => controller.abort()
  }, [loadWorkouts, loadTemplates, loadAllExercises])

  useEffect(() => {
    saveWorkoutDraft(activeDraft)
  }, [activeDraft])

  function handleLibraryChanged() {
    loadAllExercises()
    loadTemplates()
  }

  function handleStartEmptyWorkout() {
    setWorkoutSuccessMessage('')
    setActiveDraft(createEmptyDraft())
  }

  function handleStartTemplate(template) {
    setWorkoutSuccessMessage('')
    setActiveDraft(createDraftFromTemplate(template))
  }

  function handleCancelDraft() {
    clearWorkoutDraft()
    setActiveDraft(null)
  }

  function handleWorkoutSaved(created) {
    clearWorkoutDraft()
    setActiveDraft(null)
    setSubTab('workouts')
    setWorkoutSuccessMessage(
      `"${created?.title || 'Antrenman'}" başarıyla kaydedildi.`,
    )
    loadWorkouts()
  }

  function handleWorkoutDeleted(deletedId) {
    setWorkouts((prev) => prev.filter((item) => item.id !== deletedId))
  }

  if (activeDraft) {
    return (
      <ActiveWorkoutView
        draft={activeDraft}
        allExercises={allExercises}
        onChangeDraft={setActiveDraft}
        onCancelDraft={handleCancelDraft}
        onWorkoutSaved={handleWorkoutSaved}
      />
    )
  }

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Antrenman alt sekmeleri"
        className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-900 border border-zinc-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'workouts'}
          onClick={() => setSubTab('workouts')}
          className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition cursor-pointer ${
            subTab === 'workouts'
              ? 'bg-zinc-800 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Antrenmanlar
        </button>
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

      {subTab === 'workouts' && (
        <WorkoutsHistorySubTab
          workouts={workouts}
          status={workoutsStatus}
          errorMessage={workoutsError}
          successMessage={workoutSuccessMessage}
          onDismissSuccess={() => setWorkoutSuccessMessage('')}
          onRetry={() => loadWorkouts()}
          onStartEmptyWorkout={handleStartEmptyWorkout}
          onWorkoutDeleted={handleWorkoutDeleted}
        />
      )}

      {subTab === 'templates' && (
        <TemplatesSubTab
          templates={templates}
          allExercises={allExercises}
          status={templatesStatus}
          errorMessage={templatesError}
          onRetry={() => loadTemplates()}
          onTemplatesChanged={() => loadTemplates()}
          onStartTemplate={handleStartTemplate}
        />
      )}

      {subTab === 'exercises' && (
        <ExercisesSubTab onLibraryChanged={handleLibraryChanged} />
      )}
    </div>
  )
}
