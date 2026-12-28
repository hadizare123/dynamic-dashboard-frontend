<script setup>
import { computed } from 'vue'
import UiButton from './UiButton.vue'

const props = defineProps({
  page: { type: Number, default: 1 },
  pages: { type: Number, required: true },
  busy: Boolean,
  label: { type: String, default: 'صفحه‌بندی' },
})
const emit = defineEmits(['update:page'])
const format = new Intl.NumberFormat('fa-IR').format
const count = computed(() => Number.isSafeInteger(props.pages) ? Math.max(1, props.pages) : 1)
const current = computed(() => Math.min(count.value, Math.max(1, Number.isSafeInteger(props.page) ? props.page : 1)))
function move(step) {
  const next = current.value + step
  if (!props.busy && next >= 1 && next <= count.value) emit('update:page', next)
}
</script>

<template>
  <nav v-if="count > 1" class="ds-pagination" :aria-label="label" :aria-busy="busy || undefined">
    <UiButton variant="secondary" :aria-disabled="busy || current === 1" @click="move(-1)">قبلی</UiButton>
    <span role="status" aria-atomic="true">صفحهٔ {{ format(current) }} از {{ format(count) }}</span>
    <UiButton variant="secondary" :aria-disabled="busy || current === count" @click="move(1)">بعدی</UiButton>
  </nav>
</template>

<style scoped>
.ds-pagination { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: .6rem 1rem; color: var(--ui-text); }
.ds-pagination button[aria-disabled='true'] { cursor: not-allowed; opacity: .55; background: var(--ui-subtle); }
</style>
