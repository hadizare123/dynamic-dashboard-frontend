import { apiFetch } from '../../../api/authApi'

export async function archiveSettings(paths) {
  const response = await apiFetch('/api/documents/settings', paths === undefined ? {} : {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(paths)
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'دسترسی به تنظیمات بایگانی ممکن نشد.')
  return data
}

export async function convertArchiveImage(file, path, signal, personnel) {
  const params = new URLSearchParams({ path })
  if (personnel) params.set('personnel', personnel)
  const response = await apiFetch(`/api/documents/convert-pdf?${params}`, {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file, signal
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !['converted', 'skipped'].includes(data.status)) {
    const error = new Error(typeof data.detail === 'string' ? data.detail : 'تبدیل این فایل انجام نشد.')
    error.status = response.status
    throw error
  }
  return data
}

async function approvalRequest(path, options) {
  const response = await apiFetch(`/api/documents${path}`, options)
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    const error = new Error(typeof data?.detail === 'string' ? data.detail : 'ارتباط با سرویس ثبت PDF ممکن نشد.')
    error.status = response.status
    throw error
  }
  return data
}

export const fetchApprovalCategories = () => approvalRequest('/pdf/categories')
export const fetchArchiveCategoryValues = () => approvalRequest('/pdf/base-category-values')
export const approveArchivePdf = (path, categoryId, archiveCategoryValueId) => approvalRequest('/pdf/approve', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
    path,
    category_id: categoryId,
    archive_category_value_id: archiveCategoryValueId,
  }),
})

const archiveEndpoint = pdf => pdf ? '/api/documents/pdf' : '/api/documents'

export async function fetchArchiveTree(params = {}, pdf = false) {
  const response = await apiFetch(`${archiveEndpoint(pdf)}/tree?${new URLSearchParams(params)}`)
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    const detail = data?.detail
    throw new Error(typeof detail === 'string' && /[\u0600-\u06ff]/u.test(detail) ? detail : 'خواندن بایگانی ممکن نیست؛ اتصال و دسترسی را بررسی کنید.')
  }
  return response.json()
}

export const documentUrl = (file, type, pdf = false) => `${(import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')}${archiveEndpoint(pdf)}/${type}?path=${encodeURIComponent(file.path)}`
