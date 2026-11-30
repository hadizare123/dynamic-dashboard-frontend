
// Date inputs already expose Gregorian ISO strings; do not convert via a local time zone.
export function dateParameterValues(schema, draft) {
  const entries = schema.map(({ name, label, required }) => {
    const value = Object.hasOwn(draft, name) ? draft[name] : ''

    if (!value) {
      if (required) throw new Error(`وارد کردن «${label}» اجباری است.`)
      return [name, null]
    }

    const parsed = new Date(`${value}T00:00:00Z`)
    if (
      !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) ||
      value.startsWith('0000-') ||
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== value
    ) {
      throw new Error(`«${label}» باید تاریخ معتبر میلادی با قالب YYYY-MM-DD باشد.`)
    }

    return [name, value]
  })

  const values = Object.fromEntries(entries)
  if (values.from_date && values.to_date && values.from_date > values.to_date) {
    throw new Error('تاریخ شروع نباید بعد از تاریخ پایان باشد.')
  }

  return values
}
