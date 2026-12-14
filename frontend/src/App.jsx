import { useEffect, useState } from 'react'

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/$/, '')

function App() {
  const [status, setStatus] = useState('loading')
  const [serviceName, setServiceName] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function checkHealth() {
      try {
        const response = await fetch(`${API_URL}/api/health`, {
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const data = await response.json()
        if (data?.status === 'ok' && data?.service) {
          setServiceName(data.service)
          setStatus('connected')
        } else {
          throw new Error('Beklenmeyen sağlık kontrolü yanıtı')
        }
      } catch (error) {
        if (error.name === 'AbortError') return
        setErrorMessage(
          `Backend bağlantısı kurulamadı (${API_URL}/api/health).`,
        )
        setStatus('error')
      }
    }

    checkHealth()

    return () => controller.abort()
  }, [])

  return (
    <main className="page">
      <div className="container">
        <h1 className="title">Agentic Fitness Coach</h1>
        <p className="subtitle">Sistem Sağlık Durumu</p>

        {status === 'loading' && (
          <div className="card card-loading" role="status">
            <p className="status-heading">Bağlantı kontrol ediliyor...</p>
            <p className="status-detail">{API_URL}/api/health</p>
          </div>
        )}

        {status === 'connected' && (
          <div className="card card-success" role="status">
            <p className="status-heading">Backend bağlantısı aktif</p>
            <p className="status-detail">
              Servis: <span className="service-name">{serviceName}</span>
            </p>
          </div>
        )}

        {status === 'error' && (
          <div className="card card-error" role="alert">
            <p className="status-heading">Bağlantı Hatası</p>
            <p className="status-detail">{errorMessage}</p>
          </div>
        )}
      </div>
    </main>
  )
}

export default App
