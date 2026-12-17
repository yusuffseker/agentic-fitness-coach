import { supabase } from './supabase'

const API_URL = (
  (import.meta.env.VITE_API_URL || '').trim() || 'http://localhost:8000'
).replace(/\/+$/, '')

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !(value instanceof FormData) &&
    !(value instanceof Blob) &&
    !(value instanceof URLSearchParams) &&
    !(value instanceof ArrayBuffer)
  )
}

function extractErrorMessage(payload, status) {
  if (payload && typeof payload === 'object') {
    if (typeof payload.detail === 'string' && payload.detail.trim()) {
      return payload.detail
    }
    if (Array.isArray(payload.detail) && payload.detail.length > 0) {
      const first = payload.detail[0]
      if (first && typeof first.msg === 'string') {
        return first.msg
      }
    }
  }
  return `İstek başarısız oldu (HTTP ${status}).`
}

export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {})

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }

  let body = options.body
  if (isPlainObject(body)) {
    body = JSON.stringify(body)
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }
  } else if (body && !(body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (session?.access_token) {
      headers.set('Authorization', `Bearer ${session.access_token}`)
    }
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const response = await fetch(`${API_URL}${normalizedPath}`, {
    ...options,
    body,
    headers,
  })

  if (response.status === 204 || response.status === 205) {
    return null
  }

  const contentType = response.headers.get('content-type') || ''
  const rawText = await response.text().catch(() => '')
  let payload = null

  if (rawText) {
    if (contentType.includes('application/json')) {
      try {
        payload = JSON.parse(rawText)
      } catch {
        payload = null
      }
    } else {
      payload = rawText
    }
  }

  if (!response.ok) {
    const error = new Error(extractErrorMessage(payload, response.status))
    error.status = response.status
    error.data = payload
    throw error
  }

  return payload
}
