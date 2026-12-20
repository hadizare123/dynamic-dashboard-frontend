<script setup>
import { sessionUser } from '../../../api/authApi'
import { computed, ref, onMounted } from 'vue'
import { archiveSettings } from '../api/documentsApi'
const locations = ref([]), pdfLocations = ref([])
const path = ref(''), pdfPath = ref('')
const saved = ref(''), savedPdf = ref('')
const busy = ref(false), error = ref(''), message = ref('')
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
  <main dir="rtl" class="min-h-screen bg-[#17151c] p-8 text-slate-100">
    <div class="mx-auto max-w-3xl">
      <h1 class="text-xl font-bold">تنظیمات بایگانی اسناد</h1>
      <form class="skin-panel space-y-4 rounded-2xl border border-white/10 bg-[#211e28] p-6" @submit.prevent="sync(true)">
        <label for="archive-path" class="block font-bold">مسیر پوشه اصلی بایگانی</label>
        <p class="text-sm text-slate-300">از فهرست پوشه‌های بایگانی روی سرور انتخاب کنید. تغییر پوشه، فایل‌ها را جابه‌جا نمی‌کند.</p>
        <select id="archive-path" v-model="path" dir="ltr" :disabled="busy || !locations.length" class="w-full rounded-lg border border-slate-500 bg-[#17151c] p-3">
          <option disabled value="">انتخاب پوشه بایگانی</option>
          <option v-for="folder in locations" :key="folder" :value="folder">{{ folder }}</option>
        </select>
        <label for="archive-pdf-path" class="block font-bold">مسیر ذخیره PDF</label>
        <select id="archive-pdf-path" v-model="pdfPath" dir="ltr" :disabled="busy || !pdfLocations.length" class="w-full rounded-lg border border-slate-500 bg-[#17151c] p-3">
          <option disabled value="">انتخاب پوشه ذخیره PDF</option>
          <option v-for="folder in pdfLocations" :key="folder" :value="folder">{{ folder }}</option>
        </select>
        <p v-if="!busy && !error && !pdfLocations.length" class="text-sm text-slate-300">پوشهٔ مجاز ذخیره PDF روی سرور پیدا نشد.</p>
        <button data-action="create" v-if="sessionUser?.archiveAccess?.save" :disabled="busy || !canSave" class="rounded-lg bg-violet-600 px-5 py-2 disabled:opacity-50">ذخیره تنظیمات</button>
        <p v-if="message" role="status" class="text-emerald-300">{{ message }}</p>
        <p v-if="error" role="alert" class="text-rose-300">{{ error }}</p>
      </form>
    </div>
  </main>
</template>
