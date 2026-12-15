import { apiFetch } from './authApi'

export async function adminRequest(path, method = 'GET', payload) {
  const options = { method }
  if (payload !== undefined) {
    options.headers = { 'Content-Type': 'application/json' }
    options.body = JSON.stringify(payload)
  }
  const response = await apiFetch(`/api/admin${path}`, options)
  if (response.status === 204) return
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    const fallback = response.status === 422 ? 'اطلاعات واردشده معتبر نیست.' : 'ارتباط با سرویس مدیریت دسترسی ممکن نشد.'
    throw new Error(typeof data?.detail === 'string' ? data.detail : fallback)
  }
  return data
}
