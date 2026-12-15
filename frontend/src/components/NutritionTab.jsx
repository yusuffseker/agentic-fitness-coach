import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import { getTodayIsoDate } from '../lib/workoutDraft'
import FavoritesSubTab from './FavoritesSubTab'
import NutritionLogSubTab from './NutritionLogSubTab'

export default function NutritionTab({ profile }) {
  const [subTab, setSubTab] = useState('log')
  const [selectedDate, setSelectedDate] = useState(() => getTodayIsoDate())

  const [dailyData, setDailyData] = useState(null)
  const [logsStatus, setLogsStatus] = useState('loading')
  const [logsError, setLogsError] = useState('')

  const [favorites, setFavorites] = useState([])
  const [favoritesStatus, setFavoritesStatus] = useState('loading')
  const [favoritesError, setFavoritesError] = useState('')

  const loadLogs = useCallback(async (dateValue, signal) => {
    setLogsStatus('loading')
    setLogsError('')

    try {
      const data = await apiFetch(
        `/api/nutrition/logs?log_date=${encodeURIComponent(dateValue)}`,
        { signal },
      )
      setDailyData(data)
      setLogsStatus('ready')
    } catch (error) {
      if (error.name === 'AbortError') return
      setLogsError('Beslenme günlüğü yüklenemedi. Lütfen tekrar deneyin.')
      setLogsStatus('error')
    }
  }, [])

  const loadFavorites = useCallback(async (signal) => {
    setFavoritesStatus('loading')
    setFavoritesError('')

    try {
      const data = await apiFetch('/api/nutrition/favorites', { signal })
      setFavorites(Array.isArray(data) ? data : [])
      setFavoritesStatus('ready')
    } catch (error) {
      if (error.name === 'AbortError') return
      setFavoritesError('Favori yemekler yüklenemedi. Lütfen tekrar deneyin.')
      setFavoritesStatus('error')
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadLogs(selectedDate, controller.signal)
    return () => controller.abort()
  }, [selectedDate, loadLogs])

  useEffect(() => {
    const controller = new AbortController()
    loadFavorites(controller.signal)
    return () => controller.abort()
  }, [loadFavorites])

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Beslenme alt sekmeleri"
        className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-900 border border-zinc-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'log'}
          onClick={() => setSubTab('log')}
          className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition cursor-pointer ${
            subTab === 'log'
              ? 'bg-zinc-800 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Günlük
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'favorites'}
          onClick={() => setSubTab('favorites')}
          className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition cursor-pointer ${
            subTab === 'favorites'
              ? 'bg-zinc-800 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Favorilerim
        </button>
      </div>

      {subTab === 'log' && (
        <NutritionLogSubTab
          selectedDate={selectedDate}
          onChangeDate={setSelectedDate}
          dailyData={dailyData}
          status={logsStatus}
          errorMessage={logsError}
          profile={profile}
          onRetry={() => loadLogs(selectedDate)}
          onLogsChanged={() => loadLogs(selectedDate)}
          onFavoritesChanged={() => loadFavorites()}
        />
      )}

      {subTab === 'favorites' && (
        <FavoritesSubTab
          selectedDate={selectedDate}
          favorites={favorites}
          status={favoritesStatus}
          errorMessage={favoritesError}
          onRetry={() => loadFavorites()}
          onFavoritesChanged={() => loadFavorites()}
          onFavoriteLogged={() => loadLogs(selectedDate)}
        />
      )}
    </div>
  )
}
