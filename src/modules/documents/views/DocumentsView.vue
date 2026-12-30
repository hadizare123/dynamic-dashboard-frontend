<script setup>
import { computed, ref } from 'vue'
import { sessionUser } from '../../../api/authApi'
import ArchiveBranch from '../components/ArchiveBranch.vue'
import ArchiveCategoryIcon from '../components/ArchiveCategoryIcon.vue'
import PdfPreview from '../../../shared/pdf/PdfPreview.vue'
import PersonnelFilesGrid from '../components/PersonnelFilesGrid.vue'
import { useArchive } from '../composables/useArchive'

const props = defineProps({ pdfArchive: Boolean })
const showThumbnails = ref(false)
const gridFiles = ref([])
const formatCount = new Intl.NumberFormat('fa-IR').format
const canOpen = computed(() => props.pdfArchive || sessionUser.value?.archiveAccess?.documentsOpen === true)
const canOpenNewWindow = computed(() => props.pdfArchive || sessionUser.value?.archiveAccess?.documentsOpenNewWindow === true)
const canSeeFiles = computed(() => sessionUser.value?.archiveAccess?.documentsFiles === true)
const fileColumns = computed(() => sessionUser.value?.archiveAccess?.documentsFileColumns ?? {})
const kindLevel = computed(() => sessionUser.value?.archiveAccess?.documentsKindLevel ?? 0)
const canFilterKind = computed(() => kindLevel.value === 2)
const searchLevel = computed(() => props.pdfArchive ? 2 : sessionUser.value?.archiveAccess?.documentsSearchLevel ?? 0)
const personnelSearchLevel = computed(() => props.pdfArchive ? 2 : sessionUser.value?.archiveAccess?.documentsPersonnelSearchLevel ?? 0)
const reloadLevel = computed(() => props.pdfArchive ? 2 : sessionUser.value?.archiveAccess?.documentsReloadLevel ?? 0)
const canSearch = computed(() => searchLevel.value === 2)
const canFindPersonnel = computed(() => personnelSearchLevel.value === 2)
const { submitted, findPersonnel, personnelSearch, treePage, treePages, total, treeVersion, expand, openFile, search, kind, selected, loading, error, demo, viewer, activeFile, previewReady, failed, page, needle, filteredTree, files, pages, visible, url, isPdfFile, load, choose, close, hideFile } = useArchive({ pdf: props.pdfArchive, canOpen, canSearch, canFindPersonnel, canFilterKind, canSeeFiles })

function reload() {
  if (reloadLevel.value !== 2 || loading.value) return
  if (!props.pdfArchive && (!canFindPersonnel.value || !submitted.value || submitted.value !== personnelSearch.value.trim())) return
  return load()
}

function siblingFiles(nodes, path) {
  if (nodes.some(node => node.kind === 'file' && node.path === path)) {
    return nodes.filter(node => node.kind === 'file')
  }
  for (const node of nodes) {
    if (node.kind === 'file' || !node.children?.length || !path.startsWith(`${node.path}/`)) continue
    const siblings = siblingFiles(node.children, path)
    if (siblings.length) return siblings
  }
  return []
}

const previewFiles = computed(() => {
  const current = activeFile.value
  if (!current) return []
  if (files.value.some(file => file.path === current.path)) return props.pdfArchive ? files.value : gridFiles.value
  // A file opened from the folder tree may not belong to the current card list.
  const siblings = siblingFiles(filteredTree.value, current.path)
  return siblings.length ? siblings : [current]
})
const previewIndex = computed(() => previewFiles.value.findIndex(file => file.path === activeFile.value?.path))

function stepPreview(offset) {
  if (previewIndex.value < 0) return
  const next = previewFiles.value[previewIndex.value + offset]
  if (next) openFile(next)
}

function onPreviewKey(event) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.target?.closest?.('select, input, textarea, [contenteditable]')) return
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
  event.preventDefault()
  stepPreview(event.key === 'ArrowRight' ? -1 : 1)
}

function removeApproved(path) {
  const current = activeFile.value?.path === path
  const next = current && (previewFiles.value[previewIndex.value + 1] || previewFiles.value[previewIndex.value - 1])
  hideFile(path)
  if (next) openFile(next)
  else if (current) close()
}

defineExpose({ reload: load, removeApproved })
</script>
<template>
  <component :is="pdfArchive ? 'section' : 'main'" dir="rtl" class="ui-page ui-archive" :class="pdfArchive ? 'min-w-0 ui-panel p-2 sm:p-5' : 'min-h-screen px-3 py-8 sm:px-10'">
    <div class="mx-auto max-w-none">
      <header class="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <h2 v-if="pdfArchive" class="text-xl font-bold">صف PDFهای در انتظار تأیید</h2>
        <h1 v-else class="text-xl font-bold">سامانه بایگانی اسناد</h1>
      </header>
      <slot name="archive-actions" />
      <p v-if="demo" class="my-4 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200">بایگانی آزمایشی — همهٔ شناسه‌ها، نام‌ها و مدارک ساختگی‌اند.</p>
      <div class="my-5 flex flex-wrap gap-3">
        <slot name="archive-filter" />
        <button v-if="pdfArchive" type="button" :aria-pressed="showThumbnails" @click="showThumbnails = !showThumbnails" class="rounded-xl border border-white/20 px-4 py-2">{{ showThumbnails ? 'نمای آیکون' : 'نمای پیش‌نمایش' }}</button>
        <select v-else-if="kindLevel > 0" v-model="kind" :disabled="!canFilterKind" aria-label="نوع سند" class="ui-field sm:max-w-xs"><option value="all">همهٔ فایل‌ها</option><option value="pdf">PDF</option><option value="image">تصاویر</option></select>
        <button v-if="reloadLevel > 0" type="button" :disabled="reloadLevel !== 2 || loading || (!pdfArchive && (!canFindPersonnel || !submitted || submitted !== personnelSearch.trim()))" @click="reload" class="rounded-xl border border-white/20 px-4 py-2 disabled:opacity-40">بازخوانی</button>
      </div>
      <p v-if="error" role="alert" class="my-4 text-rose-300">{{ error }}</p>
      <p v-if="loading" role="status">در حال خواندن بایگانی…</p>
      <div class="grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside class="ui-panel min-w-0 max-h-[75vh] overflow-auto p-3 sm:p-4">
          <button type="button" @click="selected = null" class="mb-3 w-full rounded-lg ui-subtle p-3 text-right ui-accent">{{ pdfArchive ? 'دسته‌بندی پایه' : 'همهٔ پرسنل' }} · {{ formatCount(total) }} {{ pdfArchive ? 'مورد' : 'پرسنل' }}</button>
          <input v-if="personnelSearchLevel > 0" v-model="personnelSearch" :readonly="!canFindPersonnel" @keydown.enter.prevent="!$event.isComposing && findPersonnel()" type="search" maxlength="200" :placeholder="pdfArchive ? 'نام پوشه یا فایل در سطح اصلی…' : 'شماره پرسنلی را وارد کنید و Enter بزنید'" :aria-label="pdfArchive ? 'جستجوی پوشه‌ها و فایل‌های سطح اصلی' : 'جستجوی شماره پرسنلی با Enter'" class="ui-field mb-3 text-sm" />
          <ArchiveBranch :key="treeVersion" :nodes="filteredTree" :selected="selected?.path" :searching="!!needle || kind !== 'all'" :plain-icons="pdfArchive" :icon-only="!pdfArchive" :can-open="canOpen" @select="choose" @expand="expand" />
          <p v-if="(pdfArchive || submitted) && !loading && !error && !filteredTree.length" class="p-3 text-sm text-slate-400">موردی پیدا نشد.</p>
          <nav v-if="treePages > 1" class="sticky bottom-0 mt-3 flex items-center justify-between gap-2 border-t ui-line ui-surface py-3 text-sm" :aria-label="pdfArchive ? 'صفحه‌بندی پوشه‌ها و فایل‌ها' : 'صفحه‌بندی پرسنل'">
            <button :disabled="treePage <= 1 || loading" @click="load(treePage - 1)" class="rounded border border-white/20 px-2 py-1 disabled:opacity-40">قبلی</button>
            <span>{{ treePage.toLocaleString('fa-IR') }} از {{ treePages.toLocaleString('fa-IR') }}</span>
            <button :disabled="treePage >= treePages || loading" @click="load(treePage + 1)" class="rounded border border-white/20 px-2 py-1 disabled:opacity-40">بعدی</button>
          </nav>
          <p class="mt-2 text-xs text-slate-400">{{ pdfArchive ? 'برای خواندن اسناد داخل پوشه‌ها، آن‌ها را باز کنید.' : 'برای مشاهدهٔ اسناد، نام پرسنل را انتخاب کنید.' }}</p>
        </aside>
        <section class="ui-panel min-w-0 p-3 sm:p-5">
          <div class="mb-5 flex flex-wrap justify-between gap-2"><h2 class="break-all font-bold"><bdi>{{ (pdfArchive ? selected?.path : selected?.name) || (pdfArchive ? 'فایل‌های سطح اصلی و پوشه‌های بازشده' : 'اسناد پرسنل بازشده') }}</bdi></h2><span class="text-sm text-slate-400">{{ formatCount(files.length) }} سند</span></div>
          <p v-if="pdfArchive && !files.length" class="py-16 text-center text-slate-400">سندی مطابق فیلترها یافت نشد.</p>
          <p v-if="!pdfArchive && !submitted && canFindPersonnel" class="py-12 text-center text-slate-400">برای نمایش اسناد، ابتدا شماره پرسنلی را جستجو کنید.</p>
          <PersonnelFilesGrid v-else-if="!pdfArchive && canSeeFiles && !loading && total" v-model:search="search" :search-level="searchLevel" :column-levels="fileColumns" :files="files" :can-open="canOpen" @open="openFile" @order="gridFiles = $event" />
          <div v-else-if="pdfArchive" class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <article v-for="file in visible" :key="file.path" class="min-w-0 overflow-hidden rounded-xl border ui-line ui-file-card">
              <button type="button" @click="openFile(file)" class="block w-full text-right focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-violet-400">
              <div v-if="pdfArchive && !showThumbnails" class="flex h-24 items-center justify-center bg-white/5">
                <svg aria-hidden="true" class="archive-file-icon h-10 w-10" viewBox="0 0 24 24" fill="#fff"><path d="M5 2h9l5 5v15H5Z"/><path d="M8 12h8m-8 4h6" stroke="#475569" stroke-width="1.5"/></svg>
              </div>
              <div v-else class="flex h-40 items-center justify-center bg-white/5 p-2"><img v-if="!failed[file.path]" :src="url(file,'thumbnail')" :alt="'پیش‌نمایش ' + file.name" loading="lazy" class="h-full w-full object-contain" @error="failed[file.path] = true" /><span v-else class="text-sm text-slate-400">پیش‌نمایش در دسترس نیست</span></div>
              <div class="p-3">
                <span class="text-xs uppercase text-violet-300">{{ file.extension }} · {{ Math.ceil(file.size/1024) }} KB</span>
                <h3 class="mt-2 break-words text-sm font-semibold">{{ file.name }}</h3>
                <span v-if="!pdfArchive && file.category" class="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-md bg-sky-400/10 px-2 py-1 text-xs text-sky-200">
                  <ArchiveCategoryIcon :name="file.category.icon_key" class="h-5 w-5 shrink-0" />
                  <bdi class="min-w-0 break-words">{{ file.category.title }}</bdi>
                </span>
                <span v-if="!pdfArchive && file.category?.archive_category_value_name" class="mt-2 inline-flex max-w-full items-center rounded-md bg-emerald-400/10 px-2 py-1 text-xs text-emerald-200">
                  <bdi class="min-w-0 break-words">نوع دسته‌بندی بایگانی: {{ file.category.archive_category_value_name }}</bdi>
                </span>
                <p class="mt-2 break-words text-xs leading-5 text-slate-500">{{ file.path.split('/').slice(0,-1).join(' / ') }}</p>
              </div>
              </button>
              <slot name="file-actions" :file="file" :in-preview="false" />
            </article>
          </div>
          <nav v-if="pdfArchive && pages > 1" class="mt-5 flex flex-wrap justify-center gap-4 ui-pager" aria-label="صفحه‌بندی"><button :disabled="page === 1" @click="page--">قبلی</button><span>{{ page }} / {{ pages }}</span><button :disabled="page === pages" @click="page++">بعدی</button></nav>
        </section>
      </div>
      <dialog ref="viewer" aria-label="پیش‌نمایش سند" @cancel.prevent="close" @click.self="close" @keydown="onPreviewKey" class="fixed inset-0 m-auto h-[90vh] w-[94vw] max-w-6xl ui-panel ui-viewer p-0 backdrop:bg-black/80">
        <div v-if="canOpen && activeFile" class="flex h-full flex-col">
          <header class="shrink-0 space-y-3 border-b border-white/10 p-3 sm:p-4">
            <div class="flex items-center justify-between gap-3">
              <h2 class="min-w-0 truncate font-bold" :title="activeFile.name"><bdi>{{ activeFile.name || 'سند' }}</bdi></h2>
              <div class="flex shrink-0 items-center gap-3"><a v-if="canOpenNewWindow" :href="url(activeFile,'file')" target="_blank" rel="noopener" class="text-sm text-violet-300">پنجرهٔ جدید</a><button type="button" autofocus aria-label="بستن سند" @click="close">✕</button></div>
            </div>
            <div v-if="!pdfArchive && activeFile.category" class="flex items-center gap-2 text-sm text-sky-200">
              <ArchiveCategoryIcon :name="activeFile.category.icon_key" class="h-5 w-5 shrink-0" />
              <bdi class="min-w-0 break-words">{{ activeFile.category.title }}</bdi>
            </div>
            <div v-if="!pdfArchive && activeFile.category?.archive_category_value_name" class="text-sm text-emerald-200">
              نوع دسته‌بندی بایگانی: <bdi>{{ activeFile.category.archive_category_value_name }}</bdi>
            </div>
            <nav class="flex flex-wrap items-center justify-center gap-2 text-sm sm:gap-4" aria-label="ورق‌زدن فایل‌ها">
              <button type="button" :disabled="previewIndex <= 0" aria-keyshortcuts="ArrowRight" class="rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10 disabled:opacity-40" @click="stepPreview(-1)"><span aria-hidden="true">→</span> فایل قبلی</button>
              <span v-if="previewIndex >= 0" aria-live="polite" aria-atomic="true" class="text-slate-300"><span class="sr-only">{{ activeFile.name }}، </span>{{ formatCount(previewIndex + 1) }} از {{ formatCount(previewFiles.length) }}</span>
              <button type="button" :disabled="previewIndex < 0 || previewIndex >= previewFiles.length - 1" aria-keyshortcuts="ArrowLeft" class="rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10 disabled:opacity-40" @click="stepPreview(1)">فایل بعدی <span aria-hidden="true">←</span></button>
            </nav>
            <slot v-if="pdfArchive" name="file-actions" :file="activeFile" :in-preview="true" />
          </header>
          <div class="relative min-h-0 min-w-0 flex-1 overflow-hidden">
            <PdfPreview v-if="previewReady && isPdfFile(activeFile)" :src="url(activeFile,'file')" :title="activeFile.name || 'سند'" with-credentials class="absolute inset-0" />
            <p v-else-if="isPdfFile(activeFile)" role="status" class="absolute inset-0 grid place-items-center text-sm text-slate-300">در حال آماده‌سازی PDF…</p>
            <div v-else-if="previewReady" :key="'image:' + activeFile.path" class="absolute inset-0 grid min-h-0 min-w-0 place-items-center p-4">
              <img :src="url(activeFile,'file')" :alt="activeFile.name" class="block h-full w-full min-h-0 min-w-0 object-scale-down" />
            </div>
          </div>
        </div>
      </dialog>
    </div>
  </component>
</template>
