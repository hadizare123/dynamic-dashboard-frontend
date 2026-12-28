<script setup>
import { computed } from 'vue'
import UiFieldFrame from './UiFieldFrame.vue'
import { describedBy, fieldProps, useFieldId } from './field.js'

defineOptions({ inheritAttrs: false })
const props = defineProps({
  ...fieldProps,
  modelValue: { type: String, default: '' },
  type: { type: String, default: 'text', validator: value => ['text', 'search', 'email', 'tel', 'url', 'password'].includes(value) },
  mode: { type: String, default: 'text', validator: value => ['text', 'integer', 'amount'].includes(value) },
  normalizeDigits: Boolean,
  normalizePersian: Boolean,
  readonly: Boolean,
})
const emit = defineEmits(['update:modelValue'])
const id = useFieldId(props)
let composing = false
const numeric = computed(() => props.mode !== 'text')
const display = computed(() => format(props.modelValue))

function format(value) {
  if (props.mode !== 'amount' || !/^[0-9]+$/.test(value)) return value
  const first = value.length % 3 || 3
  return value.slice(0, first) + value.slice(first).replace(/[0-9]{3}/g, ',$&')
}

function displayOffset(value, offset) {
  if (offset === 0 || props.mode !== 'amount') return offset
  let digits = 0
  for (let i = 0; i < value.length; i++) {
    if (value[i] !== ',' && ++digits === offset) return i + 1
  }
  return value.length
}

function normalize(value) {
  if (numeric.value || props.normalizeDigits) {
    value = value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15))
  }
  if (props.normalizePersian) value = value.replace(/ي/g, 'ی').replace(/ك/g, 'ک')
  return numeric.value ? value.replace(/[^0-9]/g, '') : value
}

function syncInput(input, value, start, end, direction) {
  const formatted = format(value)
  if (input.value !== formatted) {
    input.value = formatted
    if (start !== null && end !== null) {
      input.setSelectionRange(displayOffset(formatted, start), displayOffset(formatted, end), direction)
    }
  }
  if (value !== props.modelValue) emit('update:modelValue', value)
}
function readInput(event) {
  if (composing || event.isComposing || props.disabled || props.readonly) return
  const input = event.target
  const { value: raw, selectionStart: start, selectionEnd: end, selectionDirection: direction } = input
  syncInput(input, normalize(raw), start === null ? null : normalize(raw.slice(0, start)).length,
    end === null ? null : normalize(raw.slice(0, end)).length, direction)
}
function deleteBySeparator(event) {
  if (props.mode !== 'amount' || composing || event.isComposing || props.disabled || props.readonly || !event.cancelable) return
  const input = event.target
  const { value: raw, selectionStart: cursor, selectionEnd } = input
  if (cursor === null || cursor !== selectionEnd) return
  const offset = normalize(raw.slice(0, cursor)).length
  let digit
  if (event.inputType === 'deleteContentBackward' && raw[cursor - 1] === ',') digit = offset - 1
  else if (event.inputType === 'deleteContentForward' && raw[cursor] === ',') digit = offset
  else return
  const digits = normalize(raw)
  if (digit < 0 || digit >= digits.length) return
  // A separator is generated, so delete the adjacent digit instead of reinserting the separator alone.
  event.preventDefault()
  syncInput(input, digits.slice(0, digit) + digits.slice(digit + 1), digit, digit, 'none')
}
function endComposition(event) {
  if (!composing) return
  composing = false
  readInput(event)
}
</script>

<template>
  <UiFieldFrame :id="id" :label="label" :required="required" :hint="hint" :error="error">
    <input
      v-bind="$attrs"
      :id="id"
      class="ds-control ds-control--block"
      :name="mode === 'amount' ? undefined : $attrs.name"
      :type="numeric ? 'text' : type"
      :inputmode="$attrs.inputmode ?? (numeric ? 'numeric' : undefined)"
      :dir="$attrs.dir ?? (numeric ? 'ltr' : undefined)"
      :value="display"
      :disabled="disabled"
      :readonly="readonly"
      :required="required"
      :aria-invalid="error ? 'true' : $attrs['aria-invalid']"
      :aria-describedby="describedBy(id, { hint, error }, $attrs['aria-describedby'])"
      @blur="endComposition"
      @beforeinput="deleteBySeparator"
      @input="readInput"
      @compositionstart="composing = true"
      @compositionend="endComposition"
    />
    <input v-if="mode === 'amount' && $attrs.name" type="hidden" :name="$attrs.name" :form="$attrs.form" :value="modelValue" :disabled="disabled" />
  </UiFieldFrame>
</template>
