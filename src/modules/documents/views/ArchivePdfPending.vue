<script setup>
import { onMounted, reactive, ref } from 'vue'
import { sessionUser } from '../../../api/authApi'
import { approveArchivePdf, archiveSettings, fetchApprovalCategories, fetchArchiveCategoryValues } from '../api/documentsApi'
import DocumentsView from './DocumentsView.vue'

const pdfArchive = ref(null)
const destination = ref(''), archiveDestination = ref('')
const loading = ref(true), settingsError = ref('')
const approvalCategories = ref([])
const categoriesLoading = ref(false), categoriesError = ref(''), approving = ref(''), approvalNotice = ref('')
const archiveCategoryValues = ref([]), archiveCategoryValueId = ref(null)
const archiveCategoryValuesLoading = ref(false), archiveCategoryValuesError = ref('')
const selections = reactive(Object.create(null)), approvalErrors = reactive(Object.create(null))
const canApproveFile = path => /^(?:__pdf_pending__\/)?[0-9۰-۹٠-٩]{1,32}\/.+\.pdf$/i.test(path)

function persianError(error, fallback) {
  if (/[\u0600-\u06ff]/u.test(error.message || '')) return error.message
  if (error.status === 401) return 'برای ادامه دوباره وارد سامانه شوید.'
  if (error.status === 403) return 'اجازهٔ انجام این عملیات را ندارید.'
  return fallback
}

async function readDestinations() {
  try {
    const settings = await archiveSettings()
    destination.value = settings.pdf_root_path || ''
    archiveDestination.value = settings.root_path || ''
  } catch (e) {
    settingsError.value = persianError(e, 'خواندن مسیرهای بایگانی ممکن نشد.')
  } finally {
    loading.value = false
  }
}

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

async function loadArchiveCategoryValues() {
  if (archiveCategoryValuesLoading.value || approving.value) return
  archiveCategoryValuesLoading.value = true
  archiveCategoryValuesError.value = ''
  try {
    archiveCategoryValues.value = await fetchArchiveCategoryValues()
    if (!archiveCategoryValueId.value && archiveCategoryValues.value.length) {
      archiveCategoryValueId.value = archiveCategoryValues.value[0].oc_base_valuey_id
    }
  } catch (e) {
    archiveCategoryValuesError.value = persianError(e, 'خواندن نوع دسته‌بندی بایگانی ممکن نشد.')
  } finally {
    archiveCategoryValuesLoading.value = false
  }
}

async function approve(path) {
  const categoryId = selections[path]
  if (approving.value || loading.value || !archiveDestination.value || !categoryId || !archiveCategoryValueId.value || !canApproveFile(path)) return
  approving.value = path
  approvalErrors[path] = ''
  approvalNotice.value = ''
  try {
    const result = await approveArchivePdf(path, categoryId, archiveCategoryValueId.value)
    if (result.queue_removed === false) {
      approvalErrors[path] = 'PDF در بایگانی ثبت شد، اما تغییر نام مبدأ انجام نشد. اگر فایل باز است آن را ببندید و با همین دسته‌بندی دوباره تلاش کنید.'
      return
    }
    delete selections[path]
    delete approvalErrors[path]
    approvalNotice.value = `«${path.split('/').at(-1)}» ثبت شد و از صف تأیید خارج شد.`
    pdfArchive.value?.removeApproved(path)
  } catch (e) {
    approvalErrors[path] = persianError(e, 'ثبت PDF در بایگانی ممکن نشد.')
  } finally {
    approving.value = ''
  }
}

onMounted(() => {
  readDestinations()
  if (sessionUser.value?.archiveAccess?.category) loadCategories()
  if (sessionUser.value?.archiveAccess?.approve) loadArchiveCategoryValues()
})
</script>

<template>
  <main lang="fa" dir="rtl" class="ui-page ui-archive min-h-screen px-3 py-8 sm:px-8">
    <div class="mx-auto max-w-6xl space-y-4">
      <p v-if="destination" class="break-all text-sm text-slate-300">مسیر خروجی تبدیل PDF: <bdi dir="ltr">{{ destination }}</bdi></p>
      <p v-if="settingsError" class="text-sm text-rose-300" role="alert">{{ settingsError }}</p>
      <DocumentsView ref="pdfArchive" pdf-archive>
        <template #archive-filter>
          <select v-model="archiveCategoryValueId" :disabled="archiveCategoryValuesLoading || !!approving" class="ui-field min-w-0 flex-auto text-sm disabled:opacity-50 sm:flex-1" aria-label="دسته‌بندی پایه">
            <option :value="null" disabled>دسته‌بندی پایه</option>
            <option v-for="value in archiveCategoryValues" :key="value.oc_base_valuey_id" :value="value.oc_base_valuey_id">{{ value.name }}</option>
          </select>
        </template>
        <template #archive-actions>
          <div class="mt-4 space-y-2 text-sm text-slate-300">
            <p class="text-emerald-300" role="status">{{ approvalNotice }}</p>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="font-semibold ui-text">تأیید و ثبت PDFها</h3>
            </div>
            <p>پوشهٔ شمارهٔ پرسنلی را باز کنید، روی کارت PDF کلیک کنید و از پنجرهٔ پیش‌نمایش دسته‌بندی را انتخاب کنید. رفرنس انتخاب‌شده روی همهٔ PDFهایی که ثبت می‌کنید ذخیره می‌شود.</p>
            <p v-if="categoriesLoading" role="status">در حال خواندن دسته‌بندی‌ها…</p>
            <p v-else-if="categoriesError" class="text-rose-300" role="alert">{{ categoriesError }}</p>
            <p v-else-if="!approvalCategories.length" class="text-amber-300">
              هنوز دسته‌بندی‌ای برای ثبت PDF وجود ندارد.
              <RouterLink v-if="sessionUser?.archiveCategoryAccess?.form === 2" :to="{ name: 'archive-categories' }" class="underline">تعریف دسته‌بندی</RouterLink>
            </p>
            <p v-if="archiveCategoryValuesLoading" role="status">در حال خواندن نوع دسته‌بندی بایگانی…</p>
            <p v-else-if="archiveCategoryValuesError" class="text-rose-300" role="alert">{{ archiveCategoryValuesError }}</p>
            <p v-else-if="!archiveCategoryValues.length" class="text-amber-300">برای ثبت PDF، ابتدا مقدارهای «نوع دسته‌بندی بایگانی» را در اطلاعات پایه تعریف کنید.</p>
          </div>
        </template>
        <template #file-actions="{ file, inPreview }">
          <div v-if="inPreview" class="space-y-2 border-t border-white/10 pt-3 text-sm">
            <template v-if="canApproveFile(file.path)">
              <div class="mx-auto flex max-w-md flex-col items-stretch gap-2 sm:flex-row">
                <select v-model="selections[file.path]" :aria-label="`دسته‌بندی برای ${file.name}`" :disabled="categoriesLoading || !approvalCategories.length || !!approving" class="ui-field min-w-0 flex-1 text-sm disabled:opacity-50">
                  <option :value="undefined" disabled>انتخاب دسته‌بندی</option>
                  <option v-for="category in approvalCategories" :key="category.category_id" :value="category.category_id">{{ category.title }} — {{ category.code }}</option>
                </select>
                <button data-action="create" type="button" :disabled="!sessionUser?.archiveAccess?.approve || loading || categoriesLoading || archiveCategoryValuesLoading || !selections[file.path] || !archiveCategoryValueId || !!approving || !archiveDestination" class="ui-primary min-h-10 shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50" @click="approve(file.path)">{{ approving === file.path ? 'در حال ثبت…' : 'تأیید و ثبت' }}</button>
              </div>
              <p v-if="categoriesLoading" role="status" class="text-slate-300">در حال خواندن دسته‌بندی‌ها…</p>
              <p v-else-if="categoriesError" class="text-rose-300" role="alert">{{ categoriesError }}</p>
              <p v-else-if="!approvalCategories.length" class="text-amber-300">هنوز دسته‌بندی‌ای تعریف نشده است.</p>
              <p v-else-if="!loading && !archiveDestination && !settingsError" class="text-amber-300">مسیر پوشهٔ اصلی بایگانی را در تنظیمات مشخص کنید.</p>
              <p v-if="settingsError" class="text-rose-300" role="alert">{{ settingsError }}</p>
              <p v-if="approvalErrors[file.path]" class="text-rose-300" role="alert">{{ approvalErrors[file.path] }}</p>
            </template>
            <p v-else class="text-amber-300">برای ثبت، PDF باید داخل زیرپوشه‌ای با نام شمارهٔ پرسنلی در مسیر خروجی PDF یا در صف تبدیل باشد.</p>
          </div>
        </template>
      </DocumentsView>
    </div>
  </main>
</template>
