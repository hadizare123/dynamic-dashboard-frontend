<script setup>
import UiModal from './UiModal.vue'
import UiButton from './UiButton.vue'
import UiAlert from './UiAlert.vue'

const props = defineProps({
  open: Boolean,
  title: { type: String, required: true },
  description: { type: String, required: true },
  confirmLabel: { type: String, default: 'تأیید' },
  cancelLabel: { type: String, default: 'انصراف' },
  busyLabel: { type: String, default: 'در حال انجام…' },
  busy: Boolean,
  danger: Boolean,
  error: { type: String, default: '' },
})
const emit = defineEmits(['update:open', 'confirm'])
</script>

<template>
  <UiModal :open="open" :title="title" :description="description" :busy="busy" :alert="danger" :show-close="false" @update:open="emit('update:open', $event)">
    <slot />
    <UiAlert v-if="error" variant="error">{{ error }}</UiAlert>
    <template #actions="{ dismiss }">
      <UiButton variant="secondary" data-ui-initial-focus :disabled="busy" @click="dismiss">{{ cancelLabel }}</UiButton>
      <UiButton :variant="danger ? 'danger' : 'primary'" :loading="busy" :loading-label="busyLabel" @click="!props.busy && emit('confirm')">{{ confirmLabel }}</UiButton>
    </template>
  </UiModal>
</template>
