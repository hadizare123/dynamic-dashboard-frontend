<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, shallowRef } from 'vue'
import { approveArchivePdf, archiveSettings, convertArchiveImage, fetchApprovalCategories } from '../api/documentsApi'
import DocumentsView from './DocumentsView.vue'

const pdfArchive = ref(null)

const destination = ref('')
const loading = ref(true), running = ref(false), stopping = ref(false)
const error = ref(''), current = ref(''), folderName = ref('')
const folderInput = ref(null)
const scanning = ref(false), dragDepth = ref(0)
const isJpeg = name => /\.jpe?g$/i.test(name)
const files = shallowRef([])
const ignored = ref(0)
const formatCount = new Intl.NumberFormat('fa-IR').format
const converted = ref(0), skipped = ref(0), failed = ref(0), done = ref(0)
const issues = ref([])
const archiveDestination = ref(''), approvalCategories = ref([])
const categoriesLoading = ref(false), categoriesError = ref(''), approving = ref(''), approvalNotice = ref('')
const selections = reactive(Object.create(null)), approvalErrors = reactive(Object.create(null))
const normalizePersonnel = name => name.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15))
const personnelCount = computed(() => new Set(files.value.map(entry => entry.personnel)).size)
const canApproveFile = path => /^(?:__pdf_pending__\/)?[0-9۰-۹٠-٩]{1,32}\/.+\.pdf$/i.test(path)
let controller

async function loadCategories() {
  if (categoriesLoading.value || approving.value) return
  categoriesLoading.value = true
  categoriesError.value = ''
  try {
    approvalCategories.value = await fetchApprovalCategories()
  } catch (e) {
    categoriesError.value = persianError(e, 'خواندن دسته‌بندی‌ها ممکن نشد.')
  } finally {
    categoriesLoading.value = false
  }
}

async function approve(path) {
  const categoryId = selections[path]
  if (approving.value || running.value || !categoryId || !canApproveFile(path)) return
  approving.value = path
  approvalErrors[path] = ''
  approvalNotice.value = ''
  try {
    const result = await approveArchivePdf(path, categoryId)
    if (result.queue_removed === false) {
      approvalErrors[path] = 'PDF در بایگانی ثبت شد، اما تغییر نام مبدأ انجام نشد. اگر فایل باز است آن را ببندید و با همین دسته‌بندی دوباره تلاش کنید.'
      return
    }
  } catch (e) {
    approvalErrors[path] = persianError(e, 'ثبت PDF در بایگانی ممکن نشد.')
    return
  } finally {
    approving.value = ''
  }
  delete selections[path]
  delete approvalErrors[path]
  approvalNotice.value = `«${path.split('/').at(-1)}» ثبت شد و از صف تأیید خارج شد.`
  pdfArchive.value?.removeApproved(path)
}

async function readDestination() {
  loading.value = true
  error.value = ''
  try {
    const settings = await archiveSettings()
    destination.value = settings.pdf_root_path || ''
    archiveDestination.value = settings.root_path || ''
  } catch (e) {
    destination.value = archiveDestination.value = ''
    error.value = persianError(e, 'خواندن مسیر ذخیره ممکن نشد.')
  } finally {
    loading.value = false
  }
}

function persianError(error, fallback) {
  if (/[\u0600-\u06ff]/u.test(error.message || '')) return error.message
  if (error.status === 404) return 'مسیر تبدیل در سرور پیدا نشد.'
  if (error.status === 401) return 'برای ادامه دوباره وارد سامانه شوید.'
  if (error.status === 403) return 'اجازهٔ انجام این عملیات را ندارید.'
  return fallback
}

function resetProgress() {
  converted.value = skipped.value = failed.value = done.value = 0
  issues.value = []
  error.value = ''
}

function setFolder(name, images) {
  resetProgress()
  folderName.value = name
  const eligible = []
  for (const { file, path } of images) {
    const slash = path.indexOf('/')
    if (slash < 1) continue
    const personnel = normalizePersonnel(path.slice(0, slash))
    if (!/^[0-9]{1,32}$/.test(personnel)) continue
    eligible.push({ file, path, relative: path.slice(slash + 1), personnel })
  }
  files.value = eligible
  ignored.value = images.length - eligible.length
  if (name && !images.length) error.value = 'در پوشهٔ انتخاب‌شده هیچ تصویر JPG یا JPEG پیدا نشد.'
}

function selectFolder(event) {
  const selected = Array.from(event.target.files || [])
  event.target.value = ''
  if (!selected.length || running.value || scanning.value || approving.value) return
  setFolder(selected[0].webkitRelativePath.split('/')[0], selected
    .filter(file => isJpeg(file.name))
    .map(file => ({ file, path: file.webkitRelativePath.split('/').slice(1).join('/') || file.name })))
}

function allowFolderDrag(event) {
  if (!event.dataTransfer?.types.includes('Files')) return
  event.preventDefault()
  event.dataTransfer.dropEffect = running.value || scanning.value || approving.value ? 'none' : 'copy'
  if (event.type === 'dragenter') dragDepth.value++
}

async function readFolderEntries(directory, images) {
  const pending = [{ directory, prefix: '' }]
  while (pending.length) {
    const { directory, prefix } = pending.pop()
    const reader = directory.createReader()
    // Chromium can return directory entries in batches; read until the empty batch.
    while (true) {
      const entries = await new Promise((resolve, reject) => reader.readEntries(resolve, reject))
      if (!entries.length) break
      for (const entry of entries) {
        const path = `${prefix}${entry.name}`
        if (entry.isDirectory) pending.push({ directory: entry, prefix: `${path}/` })
        else if (entry.isFile && isJpeg(entry.name)) {
          const file = await new Promise((resolve, reject) => entry.file(resolve, reject))
          images.push({ file, path })
        }
      }
    }
  }
}

async function dropFolder(event) {
  dragDepth.value = 0
  if (running.value || scanning.value || approving.value) return
  const items = Array.from(event.dataTransfer?.items || []).filter(item => item.kind === 'file')
  const getEntry = items[0]?.getAsEntry || items[0]?.webkitGetAsEntry
  if (!getEntry) {
    error.value = 'پوشه به این روش قابل خواندن نیست. از دکمهٔ «انتخاب پوشه» استفاده کنید.'
    return
  }
  const directory = items.length === 1 ? getEntry.call(items[0]) : null
  if (!directory?.isDirectory) {
    error.value = 'یک پوشه از فایل‌اکسپلورر اینجا رها کنید، نه فایل تکی یا چند پوشه.'
    return
  }
  scanning.value = true
  setFolder('', [])
  try {
    const images = []
    await readFolderEntries(directory, images)
    setFolder(directory.name, images)
  } catch {
    error.value = 'خواندن پوشه یا یکی از تصاویر ممکن نشد. دوباره امتحان کنید یا از دکمهٔ «انتخاب پوشه» استفاده کنید.'
  } finally {
    scanning.value = false
  }
}

async function convertAll() {
  if (running.value || scanning.value || approving.value || !files.value.length || !destination.value) return
  resetProgress()
  running.value = true
  stopping.value = false
  const run = new AbortController()
  controller = run
  try {
    for (const entry of files.value) {
      if (stopping.value || run.signal.aborted) break
      current.value = entry.path
      try {
        const result = await convertArchiveImage(entry.file, entry.relative, run.signal, entry.personnel)
        if (!result.path?.startsWith(`${entry.personnel}/`)) {
          error.value = 'بک‌اند هنوز خروجی را مستقیم زیر پوشهٔ پرسنلی ذخیره نمی‌کند. فایل بک‌اند را به‌روزرسانی و سرویس را ری‌استارت کنید.'
          break
        }
        if (result.status === 'converted') converted.value++
        else skipped.value++
      } catch (e) {
        if (run.signal.aborted) break
        const message = persianError(e, e.status ? 'تبدیل این تصویر انجام نشد.' : 'ارتباط با سرور برقرار نشد.')
        if (!e.status || [401, 403, 404, 409, 503].includes(e.status)) {
          error.value = `${message} تبدیل متوقف شد.`
          break
        }
        failed.value++
        if (issues.value.length < 50) issues.value.push({ path: entry.path, message })
      }
      done.value++
    }
  } finally {
    current.value = ''
    running.value = false
    stopping.value = false
    controller = undefined
    if (!run.signal.aborted && converted.value) pdfArchive.value?.reload()
  }
}

onMounted(() => { readDestination(); loadCategories() })
onUnmounted(() => controller?.abort())
</script>

<template>
  <main lang="fa" dir="rtl" class="min-h-screen bg-[#17151c] p-8 text-slate-100">
    <div class="mx-auto max-w-6xl space-y-5">
      <h1 class="text-xl font-bold">تبدیل به <bdi dir="ltr">PDF</bdi></h1>
      <details class="rounded-2xl border border-white/10 bg-[#211e28]">
        <summary class="cursor-pointer rounded-2xl bg-[#047857] px-5 py-4 font-semibold text-white focus-visible:outline focus-visible:outline-violet-400">
          تبدیل تصاویر <bdi dir="ltr" >JPG</bdi> و <bdi dir="ltr">JPEG</bdi> به <bdi dir="ltr">PDF</bdi>
        </summary>
      <form class="space-y-4 border-t border-white/10 p-5" @submit.prevent="convertAll">
        <p class="text-sm text-slate-300">پوشه‌ای از همین دستگاه انتخاب کنید. هر تصویر <bdi dir="ltr">JPG</bdi> یا <bdi dir="ltr">JPEG</bdi> به یک <bdi dir="ltr">PDF</bdi> هم‌نام تبدیل می‌شود. زیرپوشه‌ها حفظ می‌شوند و فایل‌های خروجی موجود بازنویسی نمی‌شوند.</p>
        <p v-if="loading">در حال بررسی مسیر ذخیره…</p>
        <p v-else-if="destination">مقصد: <bdi dir="ltr">{{ destination }}</bdi></p>
        <p v-else class="text-amber-300">مسیر ذخیرهٔ <bdi dir="ltr">PDF</bdi> آماده نیست. آن را در <RouterLink to="/documents/settings" class="underline">تنظیمات بایگانی</RouterLink> بررسی کنید.</p>

        <div role="group" aria-labelledby="pdf-source-label" class="space-y-2">
          <p id="pdf-source-label" class="font-bold">پوشهٔ محلی تصاویر</p>
          <input ref="folderInput" type="file" webkitdirectory multiple hidden :disabled="running || scanning || !!approving" @change="selectFolder" />
          <div
            class="space-y-3 rounded-lg border-2 border-dashed p-6 text-center"
            :class="dragDepth && !running && !scanning ? 'border-violet-400 bg-violet-500/15' : 'border-slate-500 bg-[#17151c]'"
            :aria-busy="scanning"
            @dragenter="allowFolderDrag"
            @dragover="allowFolderDrag"
            @dragleave="dragDepth = Math.max(0, dragDepth - 1)"
            @drop.prevent.stop="dropFolder"
          >
            <p class="font-semibold">پوشهٔ تصاویر را از فایل‌اکسپلورر بکشید و اینجا رها کنید</p>
            <p class="break-all text-sm text-slate-300" role="status">
              <template v-if="scanning">در حال خواندن پوشه و زیرپوشه‌ها…</template>
              <template v-else-if="folderName"><bdi>{{ folderName }}</bdi> — {{ formatCount(files.length) }} تصویر قابل تبدیل برای {{ formatCount(personnelCount) }} شمارهٔ پرسنلی</template>
              <template v-else>هنوز پوشه‌ای انتخاب نشده است.</template>
            </p>
            <button type="button" :disabled="running || scanning || !!approving" aria-describedby="pdf-folder-hint" class="rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/15 focus-visible:outline focus-visible:outline-blue-400 disabled:opacity-50" @click="folderInput?.click()">یا انتخاب پوشه با دکمه</button>
          </div>
          <p id="pdf-folder-hint" class="text-sm text-slate-300">نام پوشهٔ اصلی آزاد است؛ نام زیرپوشه‌های مستقیم آن باید شمارهٔ پرسنلی (۱ تا ۳۲ رقم، مانند <bdi dir="ltr">001234</bdi>) باشد. تصاویر فقط بعد از زدن «شروع تبدیل» به سرور ارسال می‌شوند.</p>
          <p v-if="ignored" role="status" class="text-sm text-amber-300">{{ formatCount(ignored) }} تصویر خارج از زیرپوشه‌های پرسنلی معتبر است و ارسال نمی‌شود.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="submit" :disabled="loading || running || scanning || !!approving || !destination || !files.length" class="rounded-lg bg-violet-600 px-5 py-2 disabled:opacity-50">شروع تبدیل</button>
          <button v-if="running" type="button" :disabled="stopping" class="rounded-lg border border-white/20 px-5 py-2 disabled:opacity-50" @click="stopping = true">{{ stopping ? 'در حال توقف…' : 'توقف پس از فایل جاری' }}</button>
        </div>

        <div v-if="running || done" class="space-y-2" aria-live="polite">
          <progress :value="done" :max="files.length" aria-label="پیشرفت تبدیل" class="w-full"></progress>
          <p v-if="current" class="break-all text-sm">فایل جاری: <bdi>{{ current }}</bdi></p>
          <p>تبدیل‌شده: {{ formatCount(converted) }} | از قبل موجود: {{ formatCount(skipped) }} | ناموفق: {{ formatCount(failed) }} | باقی‌مانده: {{ formatCount(files.length - done) }}</p>
        </div>
        <p v-if="error" role="alert" class="text-rose-300">{{ error }}</p>
        <details v-if="issues.length" class="text-sm text-rose-300">
          <summary>جزئیات خطاها (تا ۵۰ مورد)</summary>
          <ul class="mt-2 space-y-1">
            <li v-for="issue in issues" :key="issue.path" class="break-all"><bdi>{{ issue.path }}</bdi>: {{ issue.message }}</li>
          </ul>
        </details>
      </form>
      </details>
      <p class="text-sm text-emerald-300" role="status">{{ approvalNotice }}</p>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-300">
        <p v-if="destination" class="min-w-0 break-all">مسیر خروجی تبدیل PDF: <bdi dir="ltr">{{ destination }}</bdi></p>
        </div>
      <DocumentsView ref="pdfArchive" pdf-archive>
        <template #archive-actions>
          <div class="mt-4 space-y-2 text-sm text-slate-300">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="font-semibold text-slate-100">تأیید و ثبت PDFها</h3>
              <button type="button" :disabled="categoriesLoading || !!approving" class="rounded-lg border border-white/20 px-3 py-2 disabled:opacity-50" @click="loadCategories">بازخوانی دسته‌بندی‌ها</button>
            </div>
            <p>پوشهٔ شمارهٔ پرسنلی را باز کنید، روی کارت PDF کلیک کنید و از پنجرهٔ پیش‌نمایش دسته‌بندی را انتخاب کنید.</p>
            <p v-if="categoriesLoading" role="status">در حال خواندن دسته‌بندی‌ها…</p>
            <p v-else-if="categoriesError" class="text-rose-300" role="alert">{{ categoriesError }}</p>
            <p v-else-if="!approvalCategories.length" class="text-amber-300">ابتدا در <RouterLink :to="{ name: 'archive-categories' }" class="underline">تعریف دسته‌بندی</RouterLink> یک دسته‌بندی بسازید.</p>
          </div>
        </template>
        <template #file-actions="{ file, inPreview }">
          <div v-if="inPreview" class="space-y-2 border-t border-white/10 pt-3 text-sm">
            <template v-if="canApproveFile(file.path)">
              <div class="mx-auto flex max-w-md items-stretch gap-2">
                <select v-model="selections[file.path]" :aria-label="`دسته‌بندی برای ${file.name}`" :disabled="categoriesLoading || !approvalCategories.length || !!approving" class="min-w-0 flex-1 rounded-lg border border-white/20 bg-[#17151c] px-2 py-2 text-sm disabled:opacity-50">
                  <option :value="undefined" disabled>انتخاب دسته‌بندی</option>
                  <option v-for="category in approvalCategories" :key="category.category_id" :value="category.category_id">{{ category.title }} — {{ category.code }}</option>
                </select>
                <button type="button" :disabled="running || categoriesLoading || !selections[file.path] || !!approving || !archiveDestination" class="min-h-10 shrink-0 whitespace-nowrap rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium disabled:opacity-50" @click="approve(file.path)">{{ approving === file.path ? 'در حال ثبت…' : 'تأیید و ثبت' }}</button>
              </div>
              <p v-if="categoriesLoading" role="status" class="text-slate-300">در حال خواندن دسته‌بندی‌ها…</p>
              <p v-else-if="categoriesError" class="text-rose-300" role="alert">{{ categoriesError }}</p>
              <p v-else-if="!approvalCategories.length" class="text-amber-300">هنوز دسته‌بندی‌ای تعریف نشده است.</p>
              <p v-else-if="!loading && !archiveDestination" class="text-amber-300">مسیر پوشهٔ اصلی بایگانی را در تنظیمات مشخص کنید.</p>
              <p v-if="approvalErrors[file.path]" class="text-rose-300" role="alert">{{ approvalErrors[file.path] }}</p>
            </template>
            <p v-else class="text-amber-300">برای ثبت، PDF باید داخل زیرپوشه‌ای با نام شمارهٔ پرسنلی در مسیر خروجی PDF یا در صف تبدیل باشد.</p>
          </div>
        </template>
      </DocumentsView>
    </div>
  </main>
</template>
