<script setup>
import { ref, onMounted } from 'vue'
import { archiveSettings } from '../api/documentsApi'
const locations = ref([])
const path = ref(''), saved = ref(''), busy = ref(false), error = ref(''), message = ref('')
async function sync(write = false) {
  busy.value = true; error.value = ''; message.value = ''
  try {
    const data = await archiveSettings(write ? path.value : undefined)
    if (!write) locations.value = data.locations || []
    saved.value = data.root_path
    path.value = saved.value
    if (write) message.value = 'مسیر ذخیره شد. پرونده‌ها از این پوشه خوانده می‌شوند.'
  } catch (e) { error.value = e.message }
  finally { busy.value = false }
}
onMounted(() => sync())
</script>
<template>
  <main dir="rtl" class="min-h-screen bg-[#17151c] p-8 text-slate-100">
    <div class="mx-auto max-w-3xl">
      <h1 class="text-xl font-bold">تنظیمات بایگانی اسناد</h1>
      <form class="space-y-4 rounded-2xl border border-white/10 bg-[#211e28] p-6" @submit.prevent="sync(true)">
        <label for="archive-path" class="block font-bold">مسیر پوشه اصلی بایگانی</label>
        <p class="text-sm text-slate-300">از فهرست پوشه‌های بایگانی روی سرور انتخاب کنید. تغییر پوشه، فایل‌ها را جابه‌جا نمی‌کند.</p>
        <select id="archive-path" v-model="path" dir="ltr" required :disabled="busy || !locations.length" class="w-full rounded-lg border border-slate-500 bg-[#17151c] p-3">
          <option disabled value="">انتخاب پوشه بایگانی</option>
          <option v-for="folder in locations" :key="folder" :value="folder">{{ folder }}</option>
        </select>
        <button :disabled="busy || !path.trim() || path.trim() === saved" class="rounded-lg bg-violet-600 px-5 py-2 disabled:opacity-50">ذخیره مسیر</button>
        <p v-if="message" role="status" class="text-emerald-300">{{ message }}</p>
        <p v-if="error" role="alert" class="text-rose-300">{{ error }}</p>
      </form>
    </div>
  </main>
</template>
