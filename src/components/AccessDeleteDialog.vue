<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'

const props = defineProps({
  title: { type: String, required: true },
  description: { type: String, required: true },
  item: { type: String, required: true },
  confirmLabel: { type: String, required: true },
  busyLabel: { type: String, required: true },
  busy: Boolean,
  error: { type: String, default: '' },
})
const emit = defineEmits(['cancel', 'confirm'])
const dialog = ref(null)

onMounted(() => dialog.value.showModal())
onBeforeUnmount(() => {
  if (dialog.value?.open) dialog.value.close()
})

function cancel() {
  if (!props.busy) emit('cancel')
}
</script>

<template>
  <Teleport to="body">
    <dialog ref="dialog" class="access-delete-dialog" dir="rtl"
      aria-labelledby="access-delete-title" aria-describedby="access-delete-description"
      :aria-busy="busy" @cancel.prevent="cancel" @click.self="cancel">
      <div class="rounded-3xl border border-white/10 bg-[#211e28] p-6 text-right text-slate-100 shadow-2xl sm:p-8">
        <div class="mb-5 flex items-start justify-between gap-4">
          <span class="flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/20 bg-rose-500/10 text-rose-400">
            <svg aria-hidden="true" class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 6h18M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7M14 10v7" />
            </svg>
          </span>
          <button type="button" aria-label="بستن" :disabled="busy" @click="cancel" class="rounded-lg border border-white/15 p-2 text-slate-400 transition hover:bg-white/5 hover:text-white disabled:opacity-40">
            <svg aria-hidden="true" class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <h2 id="access-delete-title" class="text-xl font-bold tracking-tight">{{ title }}</h2>
        <p id="access-delete-description" class="mt-5 text-sm leading-7 text-slate-400">{{ description }}</p>
        <div class="mt-5 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <p dir="auto" class="break-words text-sm font-semibold">{{ item }}</p>
          <p v-if="$slots.detail" class="mt-1 break-words text-xs leading-5 text-slate-400"><slot name="detail" /></p>
        </div>
        <p v-if="error" role="alert" class="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm leading-6 text-rose-300">{{ error }}</p>
        <div class="mt-7 flex gap-3 border-t border-white/10 pt-5">
          <button type="button" autofocus :disabled="busy" @click="cancel" class="flex-1 rounded-xl border border-white/15 bg-white/5 px-2 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-50">انصراف</button>
          <button data-action="delete" type="button" :disabled="busy" @click="emit('confirm')" class="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-2 py-3 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:cursor-wait disabled:opacity-60">
            <svg v-if="busy" aria-hidden="true" class="h-4 w-4 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="3" opacity="0.25" /><path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" stroke-width="3" stroke-linecap="round" /></svg>
            {{ busy ? busyLabel : confirmLabel }}
          </button>
        </div>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.access-delete-dialog {
  width: min(28rem, calc(100vw - 2rem));
  max-height: calc(100dvh - 2rem);
  margin: auto;
  padding: 0;
  border: 0;
  border-radius: 1.5rem;
  background: transparent;
  color-scheme: dark;
}
.access-delete-dialog::backdrop { background: rgba(9, 8, 13, .75); backdrop-filter: blur(7px); }
.access-delete-dialog button:focus-visible { outline: 2px solid #94a3b8; outline-offset: 3px; }

@media (prefers-reduced-motion: no-preference) {
  .access-delete-dialog[open] { animation: access-delete-appear 180ms ease-out; }
}
@keyframes access-delete-appear {
  from { opacity: 0; transform: translateY(8px) scale(.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
</style>
