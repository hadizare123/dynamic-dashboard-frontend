const businessDayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tehran', calendar: 'gregory', numberingSystem: 'latn',
  year: 'numeric', month: '2-digit', day: '2-digit',
})
const jalali = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit',
})
export function businessDate(now = new Date()) {
  const parts = Object.fromEntries(businessDayFormat.formatToParts(now).map(({ type, value }) => [type, value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}
export function appointmentStatus(appointment, today) {
  if (appointment.startedOn > today) return 'upcoming'
  // An end date is inclusive; a missing end date is open-ended.
  if (appointment.endedOn && appointment.endedOn < today) return 'past'
  return 'current'
}
export function formatAppointmentDate(isoDate) {
  if (typeof isoDate !== 'string') return 'ثبت نشده'
  const date = new Date(`${isoDate}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? 'ثبت نشده' : jalali.format(date)
}
export const statusLabels = { current: 'فعال', past: 'پایان‌یافته', upcoming: 'آینده' }
