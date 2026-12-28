import { computed } from 'vue'

export const fieldProps = {
  id: String,
  label: { type: String, required: true },
  hint: String,
  error: String,
  required: Boolean,
  disabled: Boolean,
}

let nextId = 0
export function useFieldId(props) {
  const fallback = `ds-control-${++nextId}`
  return computed(() => props.id || fallback)
}

export function describedBy(id, { hint, error }, external) {
  return [external, hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
}
