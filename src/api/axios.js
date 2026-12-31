import axios from 'axios'

const getBaseURL = () => {
  const envUrl = import.meta.env?.VITE_API_URL || 'http://localhost:5000'
  if (typeof window !== 'undefined' && window.location.hostname &&
      window.location.hostname !== 'localhost' && envUrl.includes('localhost')) {
    return envUrl.replace('localhost', window.location.hostname)
  }
  return envUrl
}

const api = axios.create({ baseURL: getBaseURL(), withCredentials: true })

let refreshInFlight = null
let logoutInFlight = null
let generation = 0
let signedOut = false

export const sessionGeneration = () => generation

export function startSession(token) {
  generation++
  signedOut = false
  localStorage.setItem('token', token)
}

export function clearSession() {
  generation++
  signedOut = true
  localStorage.removeItem('token')
}

function redirectToLogin() {
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
    window.location.href = '/login'
  }
}

api.interceptors.request.use(async config => {
  // If sign-in is opened while logout is finishing, send it after cookie clearing.
  if (logoutInFlight && ['/api/auth/login', '/api/auth/register', '/api/auth/google'].includes(config.url)) {
    await logoutInFlight.catch(() => {})
  }
  if (config._retry && config._sessionGeneration !== generation) {
    throw new Error('Session ended before replay')
  }
  // Never inherit a bearer from a previous session or replay config.
  const token = signedOut ? null : localStorage.getItem('token')
  if (token) config.headers.set('Authorization', 'Bearer ' + token)
  else config.headers.delete('Authorization')
  config._sessionGeneration = generation
  return config
})

export function refreshSession() {
  if (signedOut || logoutInFlight) return Promise.reject(new Error('Session ended'))
  if (refreshInFlight) return refreshInFlight

  const started = generation
  const request = (async () => {
    try {
      const { data } = await api.post('/api/auth/refresh')
      const token = data?.accessToken || data?.token
      if (!token || generation !== started || signedOut) throw new Error('Refresh session ended')
      localStorage.setItem('token', token)
      return token
    } catch (error) {
      if (generation === started) {
        clearSession()
        redirectToLogin()
      }
      throw error
    } finally {
      refreshInFlight = null
    }
  })()
  refreshInFlight = request
  return request
}

export function logoutSession() {
  if (logoutInFlight) return logoutInFlight
  // Invalidate local state immediately, then wait for any Set-Cookie from refresh
  // before sending logout. A successful late refresh cannot restore localStorage.
  clearSession()
  const outstanding = refreshInFlight
  const request = (async () => {
    try {
      if (outstanding) await outstanding.catch(() => {})
      await api.post('/api/auth/logout')
    } finally {
      logoutInFlight = null
    }
  })()
  logoutInFlight = request
  return request
}

api.interceptors.response.use(res => res, async error => {
  const config = error.config
  if (!error.response || !config) throw error
  const path = config.url || ''
  if (path.includes('/api/auth/refresh') || path.includes('/api/auth/logout')) throw error
  if (config._sessionGeneration !== generation || signedOut) throw error

  const expired = error.response.status === 401 && error.response.data?.code === 'TOKEN_EXPIRED'
  if (expired && !config._retry) {
    config._retry = true
    const started = generation
    const current = localStorage.getItem('token')
    // A slow 401 may refer to the token already replaced by another request.
    if (!current || config.headers.get('Authorization') === 'Bearer ' + current) {
      await refreshSession()
    }
    if (generation !== started || signedOut) throw new Error('Session ended before replay')
    return api(config)
  }
  if (error.response.status === 401 &&
      (expired || error.response.data?.message?.includes('Token invalid')) &&
      !path.includes('/api/auth/login') && !path.includes('/api/auth/register')) {
    clearSession()
    redirectToLogin()
  }
  throw error
})

export default api
