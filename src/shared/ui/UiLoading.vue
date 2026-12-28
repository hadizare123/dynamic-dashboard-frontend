<script setup>
defineProps({
  label: { type: String, default: 'در حال بارگذاری…' },
  compact: Boolean,
})
</script>

<template>
  <span class="ui-loader" role="status" aria-atomic="true">
    <span class="ring" aria-hidden="true"></span>
    <span :class="{ hiddenLabel: compact }">{{ label }}</span>
  </span>
</template>

<style scoped>
.ui-loader { display: inline-flex; align-items: center; gap: .6em; vertical-align: middle; }
.ring { width: 1.15em; height: 1.15em; flex: none; border: 2px solid currentColor; border-inline-end-color: transparent; border-radius: 50%; animation: spin .85s linear infinite; }
.hiddenLabel { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .ring { animation: none; } }
</style>
