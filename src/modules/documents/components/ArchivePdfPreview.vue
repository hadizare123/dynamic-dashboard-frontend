<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'

const props = defineProps({ src: { type: String, required: true }, title: { type: String, required: true } })
const area = ref(null), surface = ref(null)
const pageNumber = ref(0), pageCount = ref(0), zoom = ref(1)
const pageSize = shallowRef(null), areaSize = shallowRef({ width: 0, height: 0 })
const busy = ref(true), error = ref('')
let loadingTask, renderTask, pdf, observer, disposed = false

function measure() {
  if (!area.value) return
  areaSize.value = { width: area.value.clientWidth, height: area.value.clientHeight }
}

function fitScale({ width, height }) {
  return Math.min(Math.max(1, areaSize.value.width - 24) / width,
    Math.max(1, areaSize.value.height - 24) / height)
}

const surfaceStyle = computed(() => {
  if (!pageSize.value) return undefined
  const scale = fitScale(pageSize.value) * zoom.value
  return { width: `${pageSize.value.width * scale}px`, height: `${pageSize.value.height * scale}px` }
})

async function showPage(number, nextZoom = zoom.value) {
  if (!pdf || disposed || number < 1 || number > pageCount.value) return
  busy.value = true
  error.value = ''
  try {
    const page = await pdf.getPage(number)
    if (disposed) return
    const size = page.getViewport({ scale: 1 })
    measure()
    const scale = Math.min(fitScale(size) * nextZoom * Math.min(window.devicePixelRatio || 1, 2),
      4096 / Math.max(size.width, size.height), Math.sqrt(12_000_000 / (size.width * size.height)))
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.ceil(viewport.width))
    canvas.height = Math.max(1, Math.ceil(viewport.height))
    canvas.className = 'archive-pdf-page'
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', `${props.title}، صفحهٔ ${number}`)
    // Paint off-DOM so neither an empty canvas nor an intermediate frame is visible.
    renderTask = page.render({ canvas, viewport })
    await renderTask.promise
    if (disposed) return
    pageSize.value = size
    zoom.value = nextZoom
    pageNumber.value = number
    surface.value.replaceChildren(canvas)
    area.value.scrollTop = 0
  } catch {
    if (!disposed) error.value = 'نمایش این صفحهٔ PDF ممکن نشد.'
  } finally {
    renderTask = null
    if (!disposed) busy.value = false
  }
}

function goTo(number, nextZoom = zoom.value) {
  if (!busy.value) void showPage(number, nextZoom)
}

onMounted(async () => {
  observer = new ResizeObserver(measure)
  observer.observe(area.value)
  measure()
  try {
    const assets = new URL(`${import.meta.env.BASE_URL}archive-pdf/`, document.baseURI)
    const library = new URL('pdf.min.mjs', assets).href
    const { getDocument, GlobalWorkerOptions } = await import(/* @vite-ignore */ library)
    if (disposed) return
    GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', assets).href
    loadingTask = getDocument({
      url: props.src,
      withCredentials: true,
      isEvalSupported: false,
      enableXfa: false,
      cMapUrl: new URL('cmaps/', assets).href,
      standardFontDataUrl: new URL('standard_fonts/', assets).href,
      wasmUrl: new URL('wasm/', assets).href,
      iccUrl: new URL('iccs/', assets).href,
    })
    pdf = await loadingTask.promise
    if (disposed) return
    pageCount.value = pdf.numPages
    await showPage(1)
  } catch {
    if (!disposed) {
      error.value = 'باز کردن PDF ممکن نشد.'
      busy.value = false
    }
  }
})

onBeforeUnmount(() => {
  disposed = true
  observer?.disconnect()
  renderTask?.cancel()
  void loadingTask?.destroy().catch(() => {})
})
</script>

<template>
  <section class="flex h-full min-h-0 flex-col" :aria-label="`نمایش PDF: ${title}`" :aria-busy="busy">
    <nav :class="{ invisible: !pageNumber }" aria-label="کنترل صفحه و بزرگ‌نمایی PDF" class="flex shrink-0 flex-wrap items-center justify-center gap-2 border-b border-white/10 p-2 text-sm">
      <button type="button" class="rounded border border-white/20 px-2 py-1 disabled:opacity-40" :disabled="busy || pageNumber <= 1" @click="goTo(pageNumber - 1)">صفحهٔ قبل</button>
      <span aria-live="polite">{{ pageNumber.toLocaleString('fa-IR') }} از {{ pageCount.toLocaleString('fa-IR') }}</span>
      <button type="button" class="rounded border border-white/20 px-2 py-1 disabled:opacity-40" :disabled="busy || pageNumber >= pageCount" @click="goTo(pageNumber + 1)">صفحهٔ بعد</button>
      <button type="button" aria-label="کوچک‌نمایی" class="rounded border border-white/20 px-2 py-1 disabled:opacity-40" :disabled="busy || zoom <= 1" @click="goTo(pageNumber, zoom - 0.25)">−</button>
      <button type="button" aria-label="بزرگ‌نمایی" class="rounded border border-white/20 px-2 py-1 disabled:opacity-40" :disabled="busy || zoom >= 3" @click="goTo(pageNumber, zoom + 0.25)">+</button>
      <button type="button" class="rounded border border-white/20 px-2 py-1 disabled:opacity-40" :disabled="busy || zoom === 1" @click="goTo(pageNumber, 1)">اندازهٔ صفحه</button>
    </nav>
    <p v-if="error" role="alert" class="shrink-0 p-3 text-center text-sm text-rose-300">{{ error }}</p>
    <div ref="area" class="relative min-h-0 flex-1 overflow-auto [scrollbar-gutter:stable]">
      <div v-if="busy && !pageNumber" role="status" class="absolute inset-0 grid place-items-center p-3 text-sm text-slate-300">در حال آماده‌سازی PDF…</div>
      <div class="flex min-h-full min-w-full p-3">
        <div ref="surface" class="archive-pdf-surface m-auto shrink-0" :style="surfaceStyle" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.archive-pdf-surface :deep(.archive-pdf-page) { display: block; width: 100%; height: 100%; }
</style>
