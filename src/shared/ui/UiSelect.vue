<script setup>
import { computed } from 'vue'
import UiFieldFrame from './UiFieldFrame.vue'
import { describedBy, fieldProps, useFieldId } from './field.js'

defineOptions({ inheritAttrs: false })
const props = defineProps({
  ...fieldProps,
  modelValue: { type: [String, Number], default: null },
  options: { type: Array, required: true },
  placeholder: { type: String, default: 'انتخاب کنید…' },
  placeholderDisabled: Boolean,
})
const emit = defineEmits(['update:modelValue'])
const id = useFieldId(props)
const selection = computed({
  get: () => props.modelValue ?? '',
  set: value => emit('update:modelValue', value === '' ? null : value),
})
</script>

<template>
  <UiFieldFrame :id="id" :label="label" :required="required" :hint="hint" :error="error">
    <select
      v-bind="$attrs"
      :id="id"
      v-model="selection"
      class="ds-control ds-control--block"
      :disabled="disabled"
      :required="required"
      :aria-invalid="error ? 'true' : $attrs['aria-invalid']"
      :aria-describedby="describedBy(id, { hint, error }, $attrs['aria-describedby'])"
    >
      <option value="" :disabled="required || placeholderDisabled">{{ placeholder }}</option>
      <option v-for="option in options" :key="option.value" :value="option.value" :disabled="option.disabled">{{ option.label }}</option>
    </select>
  </UiFieldFrame>
</template>
