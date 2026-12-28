<script setup>
import { sessionUser } from '../../../api/authApi'
import { computed, ref, onMounted } from 'vue'
import { archiveSettings } from '../api/documentsApi'
import { UiButton, UiSelect } from '../../../shared/ui'
const locations = ref([]), pdfLocations = ref([])
const path = ref(''), pdfPath = ref('')
const saved = ref(''), savedPdf = ref('')
const busy = ref(false), error = ref(''), message = ref('')
const folderOptions = folders => folders.map(folder => ({ label: folder, value: folder }))
const archiveOptions = computed(() => folderOptions(locations.value))
const pdfOptions = computed(() => folderOptions(pdfLocations.value))
const canSave = computed(() =>
  (locations.value.includes(path.value) && path.value !== saved.value) ||
  (pdfLocations.value.includes(pdfPath.value) && pdfPath.value !== savedPdf.value)
)

async function sync(write = false) {
  if (busy.value || (write && !canSave.value)) return
  busy.value = true; error.value = ''; message.value = ''
  try {
    const changes = {}
    if (write && locations.value.includes(path.value) && path.value !== saved.value) changes.root_path = path.value
    if (write && pdfLocations.value.includes(pdfPath.value) && pdfPath.value !== savedPdf.value) changes.pdf_root_path = pdfPath.value
    const data = await archiveSettings(write ? changes : undefined)
    locations.value = data.locations || []
    pdfLocations.value = data.pdf_locations || []
    saved.value = data.root_path || ''
    savedPdf.value = data.pdf_root_path || ''
    path.value = locations.value.includes(saved.value) ? saved.value : ''
    pdfPath.value = savedPdf.value
    if (write) message.value = 'تنظیمات مسیر ذخیره شد.'
  } catch (e) { error.value = e.message }
  finally { busy.value = false }
}
onMounted(() => sync())
</script>
<template>
  <main dir="rtl" class="ui-page min-h-screen p-3 sm:p-8">
    <div class="mx-auto max-w-3xl space-y-6">
      <h1 class="text-xl font-bold">تنظیمات بایگانی اسناد</h1>
      <form class="ui-panel space-y-4 p-4 sm:p-6" @submit.prevent="sync(true)">
        <UiSelect id="archive-path" v-model="path" label="مسیر پوشه اصلی بایگانی" dir="ltr"
          hint="از فهرست پوشه‌های بایگانی روی سرور انتخاب کنید. تغییر پوشه، فایل‌ها را جابه‌جا نمی‌کند."
          placeholder="انتخاب پوشه بایگانی" placeholder-disabled :options="archiveOptions" :disabled="busy || !locations.length" />
        <UiSelect id="archive-pdf-path" v-model="pdfPath" label="مسیر ذخیره PDF" dir="ltr"
          placeholder="انتخاب پوشه ذخیره PDF" placeholder-disabled :options="pdfOptions" :disabled="busy || !pdfLocations.length" />
        <p v-if="!busy && !error && !pdfLocations.length" class="ui-muted text-sm">پوشهٔ مجاز ذخیره PDF روی سرور پیدا نشد.</p>
        <UiButton data-action="create" v-if="sessionUser?.archiveAccess?.save" type="submit" :disabled="busy || !canSave">ذخیره تنظیمات</UiButton>
        <p v-if="message" role="status" class="ui-good">{{ message }}</p>
        <p v-if="error" role="alert" class="ui-danger">{{ error }}</p>
      </form>
    </div>
  </main>
</template>
