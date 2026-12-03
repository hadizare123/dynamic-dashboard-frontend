import { apiFetch } from '../../../api/authApi'

export async function archiveSettings(path) {
  const response = await apiFetch('/api/documents/settings', path === undefined ? {} : {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ root_path: path })
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'دسترسی به تنظیمات بایگانی ممکن نشد.')
  return data
}

export async function fetchArchiveTree(params = {}) {
  const response = await apiFetch(`/api/documents/tree?${new URLSearchParams(params)}`)
  if (!response.ok) throw new Error('خواندن بایگانی ممکن نیست؛ اتصال و دسترسی را بررسی کنید.')
  return response.json()
}

export const documentUrl = (file, type) => `${(import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')}/api/documents/${type}?path=${encodeURIComponent(file.path)}`
