<script setup>
import UiFieldFrame from './UiFieldFrame.vue'
import { describedBy, fieldProps, useFieldId } from './field.js'

defineOptions({ inheritAttrs: false })
const props = defineProps({
  ...fieldProps,
  modelValue: Boolean,
})
const emit = defineEmits(['update:modelValue'])
const id = useFieldId(props)
</script>

<template>
  <UiFieldFrame :id="id" :label="label" :required="required" :hint="hint" :error="error" inline>
    <input
      v-bind="$attrs"
      :id="id"
      type="checkbox"
      class="ds-control ds-check"
      :checked="modelValue"
      :disabled="disabled"
      :required="required"
      :aria-invalid="error ? 'true' : $attrs['aria-invalid']"
      :aria-describedby="describedBy(id, { hint, error }, $attrs['aria-describedby'])"
      @change="emit('update:modelValue', $event.target.checked)"
    />
  </UiFieldFrame>
</template>
