import { apiFetch } from '../../../api/authApi'

export async function fetchArchiveTree(params = {}) {
  const response = await apiFetch(`/api/documents/tree?${new URLSearchParams(params)}`)
  if (!response.ok) throw new Error('خواندن بایگانی ممکن نیست؛ اتصال و دسترسی را بررسی کنید.')
  return response.json()
}

export const documentUrl = (file, type) => `${(import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')}/api/documents/${type}?path=${encodeURIComponent(file.path)}`
