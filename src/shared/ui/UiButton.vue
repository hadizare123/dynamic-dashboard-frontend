<script setup>
import UiLoading from './UiLoading.vue'
defineProps({
  variant: { type: String, default: 'primary', validator: v => ['primary','secondary','danger','ghost'].includes(v) },
  type: { type: String, default: 'button', validator: v => ['button','submit','reset'].includes(v) },
  loading: Boolean,
  loadingLabel: { type: String, default: 'در حال پردازش…' },
  disabled: Boolean,
  block: Boolean,
})
</script>

<template>
  <button class="ui-btn" :class="[variant, { block }]" :type="type" :disabled="disabled || loading" :aria-busy="loading">
    <UiLoading v-if="loading" :label="loadingLabel" />
    <slot v-else />
  </button>
</template>

<style scoped>
.ui-btn { display: inline-flex; align-items: center; justify-content: center; gap: .5rem; min-height: 2.75rem; padding: .5rem 1.1rem; border-radius: var(--ui-field-radius); border: 1px solid var(--ui-line); color: var(--ui-text); background: var(--ui-subtle); font-weight: 700; cursor: pointer; }
.ui-btn.block { width: 100%; }
.ui-btn.ghost { border-color: transparent; background: transparent; color: var(--ui-focus); }
.ui-btn.danger { color: var(--ui-danger); border-color: currentColor; }
.ui-btn:not(:disabled):hover { background: var(--ui-raised); }
.ui-btn.primary { color: var(--ui-on-primary); background: var(--ui-primary); border-color: transparent; }
.ui-btn.primary:not(:disabled):hover { background: var(--ui-primary-hover); }
.ui-btn:disabled { cursor: not-allowed; opacity: .55; }
.ui-btn[aria-busy=true] { cursor: progress; opacity: 1; }
.ui-btn:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus); outline-offset: 3px; }
</style>
