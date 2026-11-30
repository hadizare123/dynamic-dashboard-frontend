import { apiFetch } from './authApi'

async function responseData(response) {
  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    const detail =
      typeof payload?.detail === 'string'
        ? payload.detail
        : `خطا در ارتباط با سرور: ${response.status}`

    throw Object.assign(new Error(detail), { status: response.status })
  }

  if (!payload) throw new Error('پاسخ سرور معتبر نیست.')

  return payload
}

export async function fetchDashboard(dashboardId) {
  return responseData(await apiFetch(`/dashboards/${dashboardId}`))
}

export async function fetchWidgetData(dashboardId, widgetId, parameters, signal) {
  return responseData(
    await apiFetch(`/dashboards/${dashboardId}/widgets/${widgetId}/data`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parameters }),
      signal
    })
  )
}
