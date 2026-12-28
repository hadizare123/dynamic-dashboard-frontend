<script setup>
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import UiButton from './UiButton.vue'

const props = defineProps({
  open: Boolean,
  title: { type: String, required: true },
  description: { type: String, default: '' },
  busy: Boolean,
  dismissOnBackdrop: { type: Boolean, default: false },
  showClose: { type: Boolean, default: true },
  alert: Boolean,
})
const emit = defineEmits(['update:open'])
const id = useId()
const dialog = ref(null)
const heading = ref(null)
let opener
let startedOnBackdrop = false
function sync() {
  const el = dialog.value
  if (props.open && !el.open) {
    if (document.activeElement instanceof HTMLElement) opener = document.activeElement
    el.showModal()
    // Prefer an explicitly designated control. Otherwise announce the title first.
    const initial = el.querySelector('[data-ui-initial-focus]:not(:disabled)')
    initial?.focus({ preventScroll: true })
    if (!initial || document.activeElement !== initial) heading.value.focus({ preventScroll: true })
  } else if (!props.open && el.open) {
    el.close()
    restoreFocus()
  }
}
function restoreFocus() {
  const target = opener
  opener = undefined
  if (document.activeElement !== document.body && !dialog.value?.contains(document.activeElement)) return
  if (target?.isConnected) target.focus({ preventScroll: true })
}
function dismiss() {
  if (!props.busy) emit('update:open', false)
}
function nativeClosed() {
  if (dialog.value.open) return
  restoreFocus()
  if (props.open) emit('update:open', false)
}
function backdropClick(event) {
  if (startedOnBackdrop && event.target === dialog.value && props.dismissOnBackdrop) dismiss()
  startedOnBackdrop = false
}
function cycleTab(event) {
  if (event.key !== 'Tab' || event.defaultPrevented) return
  const el = dialog.value
  const controls = [...el.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex], [contenteditable], iframe')]
    .filter(node => node.tabIndex >= 0 && !node.matches(':disabled') && !node.closest('[inert]') && node.getClientRects().length && getComputedStyle(node).visibility === 'visible')
  const active = document.activeElement
  if (!controls.length || (event.shiftKey ? active === controls[0] || active === heading.value : active === controls.at(-1))) {
    event.preventDefault()
    const target = (event.shiftKey ? controls.at(-1) : controls[0]) || heading.value
    target.focus()
  }
}
onMounted(sync)
watch(() => props.open, sync, { flush: 'post' })
watch(() => props.busy, busy => {
  if (busy && dialog.value.open && !dialog.value.contains(document.activeElement)) heading.value?.focus({ preventScroll: true })
}, { flush: 'post' })
onBeforeUnmount(() => {
  if (dialog.value?.open) dialog.value.close()
  restoreFocus()
})
</script>

<template>
  <dialog ref="dialog" class="ds-modal" :role="alert ? 'alertdialog' : undefined"
    :aria-labelledby="`${id}-title`" :aria-describedby="description ? `${id}-description` : undefined"
    @cancel.prevent="dismiss" @close="nativeClosed" @keydown="cycleTab"
    @pointerdown="startedOnBackdrop = $event.target === dialog" @pointercancel="startedOnBackdrop = false" @click="backdropClick">
    <div v-if="open" class="ds-modal-shell">
      <header class="ds-modal-header">
        <h2 :id="`${id}-title`" ref="heading" tabindex="-1">{{ title }}</h2>
        <UiButton v-if="showClose" variant="ghost" aria-label="بستن پنجره" :disabled="busy" @click="dismiss"><span aria-hidden="true">×</span></UiButton>
      </header>
      <div class="ds-modal-body">
        <p v-if="description" :id="`${id}-description`">{{ description }}</p>
        <slot />
      </div>
      <footer v-if="$slots.actions" class="ds-modal-actions"><slot name="actions" :dismiss="dismiss" /></footer>
    </div>
  </dialog>
</template>

<style scoped>
.ds-modal { position: fixed; inset: 0; margin: auto; padding: 0; inline-size: min(34rem, calc(100% - 2rem)); max-inline-size: none; max-block-size: min(90vh, calc(100dvh - 2rem)); overflow: auto; overscroll-behavior: contain; background: var(--ui-surface); color: var(--ui-text); color-scheme: var(--ui-scheme); border: 1px solid var(--ui-line); border-radius: var(--ui-panel-radius); box-shadow: 0 .75rem 3rem #0005; }
.ds-modal::backdrop { background: rgb(0 0 0 / .58); }
.ds-modal-shell { display: grid; gap: 1rem; padding: clamp(.85rem, 3vw, 1.35rem); overflow-wrap: anywhere; }
.ds-modal-header, .ds-modal-actions { display: flex; align-items: center; gap: .65rem; }
.ds-modal-header { justify-content: space-between; }
.ds-modal-header h2 { margin: 0; font-size: 1.15rem; font-weight: 700; }
.ds-modal-header button { flex-shrink: 0; }
.ds-modal-body { display: grid; gap: .65rem; }
.ds-modal-body p { margin: 0; }
.ds-modal-actions { flex-wrap: wrap; justify-content: flex-end; border-block-start: 1px solid var(--ui-line); padding-block-start: .75rem; }
</style>
