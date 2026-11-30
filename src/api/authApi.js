import { ref } from 'vue'

const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')

export const sessionUser = ref(null)

export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers)
  const method = (options.method || 'GET').toUpperCase()
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) headers.set('X-Dashboard-CSRF', '1')
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers, credentials: 'include' })
  if (response.status === 401 && !path.startsWith('/api/auth/')) {
    sessionUser.value = null
    window.dispatchEvent(new Event('dashboard-session-expired'))
  }
  return response
}

export function login(username, password) {
  return apiFetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  })
}

export function logout() {
  return apiFetch('/api/auth/logout', { method: 'POST' })
}
