<script setup>
defineProps({
  variant: { type: String, default: 'info', validator: v => ['info','success','warning','error'].includes(v) },
  title: String,
  dismissible: Boolean,
})
defineEmits(['dismiss'])
</script>

<template>
  <div class="ui-notice" :class="variant" :role="variant === 'error' ? 'alert' : 'status'">
    <div><strong v-if="title">{{ title }}</strong><slot /></div>
    <button v-if="dismissible" type="button" aria-label="بستن پیام" @click="$emit('dismiss')">×</button>
  </div>
</template>

<style scoped>
.ui-notice { color: var(--ui-focus); display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding: .75rem 1rem; border-inline-start: 4px solid currentColor; border-radius: var(--ui-field-radius); background: color-mix(in srgb, currentColor 8%, transparent); overflow-wrap: anywhere; }
.success { color: var(--ui-good); }
.warning { color: var(--ui-warning); }
.error { color: var(--ui-danger); }
strong { display: block; }
button { font-size: 1.4rem; min-width: 2.5rem; min-height: 2.5rem; border-radius: 50%; }
button:hover { background: var(--ui-raised); }
button:focus-visible { outline: 2px solid currentColor; }
</style>
