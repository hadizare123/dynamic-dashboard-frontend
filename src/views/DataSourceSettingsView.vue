<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { apiFetch } from '../api/authApi'

const endpoint = '/api/admin/dashboard/queries/sources'
const emptyForm = () => ({ source_kind: 'DATABASE', display_name: '', source_key: '', db_type: 'postgresql', oracle_mode: 'service', host: '', port: 5432, database: '', username: '', password: '', is_active: true })
const form = reactive(emptyForm())
const emptyService = () => ({ url: '', method: 'GET', auth_type: 'none', auth_username: '', auth_header: 'X-API-Key', data_path: 'data', columns_path: 'columns', timeout: 15, body: null })
const service = reactive(emptyService())
const credential = ref('')
const hasCredential = ref(false)
const serviceHeaders = ref([])
const bodyText = ref('{}')
const testing = ref(false)
const isService = computed(() => form.source_kind === 'HTTP_SERVICE')
const sources = ref([])
const formOpen = ref(true)
const formPanel = ref(null)
const loading = ref(false)
const saving = ref(false)
const opening = ref(false)
const deleting = ref(false)
const busy = computed(() => loading.value || saving.value || opening.value || deleting.value || testing.value)
const editingSource = ref(null)
const pendingDelete = ref(null)
const deleteDialog = ref(null)
const listError = ref('')
const deleteError = ref('')
const error = ref('')
const message = ref('')
const commonFields = [
  { key: 'display_name', label: 'نام نمایشی', max: 100, hint: 'مثلاً سرویس فروش' },
  { key: 'source_key', label: 'کلید یکتا', max: 50, hint: 'sales_reporting', ltr: true, pattern: '[A-Za-z][A-Za-z0-9_]*' }
]
const databaseFields = [
  { key: 'host', label: 'میزبان', max: 253, hint: 'db.example.com', ltr: true },
  { key: 'database', label: 'نام پایگاه داده', max: 63, hint: 'reporting', ltr: true },
  { key: 'username', label: 'نام کاربری', max: 100, hint: 'report_reader', ltr: true }
]
const fields = computed(() => isService.value ? commonFields : [...commonFields, ...databaseFields])
const primaryButton = 'rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-300/60 disabled:cursor-not-allowed disabled:opacity-50'
const editButton = 'rounded-lg border border-sky-400/30 bg-sky-500/10 px-4 py-2 text-sm font-semibold text-sky-200 transition hover:bg-sky-500/20 disabled:opacity-50'
const deleteButton = 'rounded-lg border border-rose-400/30 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-50'
const cancelButton = 'rounded-xl border border-white/15 bg-white/[0.04] px-6 py-3 text-sm font-bold text-gray-200 transition hover:bg-white/[0.08] disabled:opacity-50'

function resetForm() {
  editingSource.value = null
  Object.assign(form, emptyForm())
  Object.assign(service, emptyService())
  credential.value = ''
  hasCredential.value = false
  serviceHeaders.value = []
  bodyText.value = '{}'
  error.value = ''
}

function toggleForm() {
  if (busy.value) return
  formOpen.value = !formOpen.value
  if (!formOpen.value) form.password = ''
}

function requestError(status, action) {
  if (status === 401 || status === 403) return 'این عملیات فقط برای مدیر سامانه مجاز است.'
  if (status === 405 || status === 501 || (status === 404 && action === 'ثبت')) return 'مسیر این عملیات هنوز در سرور فعال نیست.'
  if (status === 404) return 'منبع داده پیدا نشد یا مسیر این عملیات هنوز در سرور فعال نیست.'
  if (status === 409) return action === 'حذف'
    ? 'منبع داده در حال استفاده است یا حذف آن با وضعیت فعلی سازگار نیست.'
    : 'این کلید منبع داده قبلاً ثبت شده یا قابل استفاده نیست.'
  if (status === 400 || status === 422) return 'اطلاعات درخواست معتبر نیست. ورودی‌ها را بررسی کنید.'
  return `${action} منبع داده ناموفق بود.`
}

async function loadSources() {
  if (loading.value) return
  loading.value = true
  listError.value = ''
  try {
    const response = await apiFetch(`${endpoint}?include_inactive=true`)
    if (!response.ok) throw new Error()
    const items = await response.json()
    if (!Array.isArray(items)) throw new Error()
    sources.value = items
  } catch {
    listError.value = 'فهرست منابع داده دریافت نشد.'
  } finally {
    loading.value = false
  }
}

async function startEdit(source) {
  if (busy.value) return
  opening.value = true
  error.value = ''
  message.value = ''
  form.password = ''
  formOpen.value = true
  try {
    const response = await apiFetch(`${endpoint}/${source.source_id}`)
    if (!response.ok) {
      error.value = requestError(response.status, 'ویرایش')
      return
    }
    const details = await response.json()
    if (details?.source_id !== source.source_id || typeof details.is_active !== 'boolean') throw new Error()
    const kind = details.source_kind ?? 'DATABASE'
    if (kind !== 'DATABASE' && kind !== 'HTTP_SERVICE') throw new Error()
    const visibleFields = kind === 'HTTP_SERVICE' ? commonFields : [...commonFields, ...databaseFields]
    if (!visibleFields.every(({ key }) => typeof details[key] === 'string')) throw new Error()
    if (kind === 'DATABASE' && (!Number.isInteger(details.port) || typeof details.db_type !== 'string')) throw new Error()
    const allowed = Object.fromEntries(visibleFields.map(({ key }) => [key, details[key]]))
    const dbDetails = kind === 'DATABASE' ? { db_type: details.db_type.toLowerCase(), port: details.port, oracle_mode: details.oracle_mode ?? 'service' } : {}
    Object.assign(form, emptyForm(), allowed, dbDetails, { source_kind: kind, is_active: details.is_active })
    Object.assign(service, emptyService(), details.service_config ?? {})
    credential.value = ''
    hasCredential.value = details.has_credential === true
    serviceHeaders.value = (details.header_names ?? []).map(name => ({ name, value: '', stored: true }))
    bodyText.value = JSON.stringify(service.body ?? {}, null, 2)
    editingSource.value = source
  } catch {
    error.value = 'جزئیات منبع برای ویرایش دریافت نشد.'
  } finally {
    opening.value = false
    await nextTick()
    formPanel.value?.scrollIntoView({ block: 'start' })
  }
}

async function saveSource() {
  if (busy.value) return
  error.value = ''
  message.value = ''
  const source = editingSource.value
  const action = source ? 'ویرایش' : 'ثبت'
  if (!fields.value.every(({ key }) => form[key]) || !/^[A-Za-z][A-Za-z0-9_]*$/.test(form.source_key) ||
      (!isService.value && ((!source && !form.password) || !Number.isInteger(form.port) || form.port < 1 || form.port > 65535))) {
    error.value = 'فیلدهای ضروری و کلید منبع را بررسی کنید.'
    return
  }
  let payload
  if (isService.value) {
    let body = null
    try {
      if (service.method === 'POST') {
        body = JSON.parse(bodyText.value)
        if (!body || Array.isArray(body) || typeof body !== 'object') throw new Error()
      }
    } catch { error.value = 'بدنهٔ درخواست باید یک شیء JSON معتبر باشد.'; return }
    const names = serviceHeaders.value.map(header => header.name.trim().toLowerCase())
    if (names.some(name => !name) || new Set(names).size !== names.length) {
      error.value = 'نام هدرها باید غیرخالی و یکتا باشد.'; return
    }
    payload = { source_kind: 'HTTP_SERVICE', service_key: 'http', display_name: form.display_name,
      source_key: form.source_key, is_active: form.is_active, service_config: { ...service, body },
      headers: Object.fromEntries(serviceHeaders.value.map(header => [header.name.trim(), header.stored && !header.value ? null : header.value])),
      ...(credential.value ? { credential: credential.value } : {}) }
  } else payload = { ...form }
  if (source && !payload.password) delete payload.password
  saving.value = true
  try {
    const response = await apiFetch(source ? `${endpoint}/${source.source_id}` : endpoint, {
      method: source ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    if (!response.ok) {
      const details = await response.json().catch(() => ({}))
      error.value = typeof details.detail === 'string' ? details.detail : requestError(response.status, action)
      return
    }
    const result = await response.json()
    if (!Number.isInteger(result?.source_id) || (source && result.source_id !== source.source_id)) throw new Error()
    resetForm()
    message.value = source ? 'تغییرات منبع داده ذخیره شد.' : 'منبع داده با موفقیت ثبت شد.'
    await loadSources()
  } catch {
    error.value = 'نتیجهٔ ذخیره مشخص نیست. پیش از تلاش دوباره، فهرست را بازخوانی کنید.'
  } finally {
    form.password = ''
    saving.value = false
  }
}

function openDelete(source) {
  if (busy.value || !source || !deleteDialog.value) return
  pendingDelete.value = source
  deleteError.value = ''
  deleteDialog.value.showModal()
}

function closeDelete() {
  if (deleting.value) return
  deleteDialog.value?.close()
  pendingDelete.value = null
  deleteError.value = ''
}

async function confirmDelete() {
  if (deleting.value || !pendingDelete.value) return
  const id = pendingDelete.value.source_id
  deleting.value = true
  deleteError.value = ''
  let removed = false
  try {
    const response = await apiFetch(`${endpoint}/${id}`, { method: 'DELETE' })
    if (!response.ok) {
      deleteError.value = requestError(response.status, 'حذف')
      return
    }
    if (response.status !== 204 && (await response.json())?.ok !== true) throw new Error()
    removed = true
    if (editingSource.value?.source_id === id) resetForm()
    sources.value = sources.value.filter(source => source.source_id !== id)
    message.value = 'منبع داده حذف شد.'
  } catch {
    deleteError.value = 'نتیجهٔ حذف مشخص نیست. پیش از تلاش دوباره، فهرست را بازخوانی کنید.'
  } finally {
    deleting.value = false
    if (removed) closeDelete()
  }
}

onMounted(loadSources)

async function testService(source) {
  if (busy.value) return
  testing.value = true
  error.value = ''
  message.value = ''
  try {
    const response = await apiFetch(`${endpoint}/${source.source_id}/test`, { method: 'POST' })
    const result = await response.json()
    if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : 'آزمایش سرویس ناموفق بود.')
    message.value = result.kind === 'DATABASE' ? `اتصال ${source.display_name} موفق بود.` : `اتصال ${source.display_name} موفق بود: ${result.row_count} ردیف و ${result.columns.length} ستون.`
  } catch (exception) { error.value = exception.message; formOpen.value = true }
  finally { testing.value = false }
}
</script>

<template>
  <main dir="rtl" class="min-h-screen bg-[#17151C] px-4 py-8 text-gray-100">
    <div class="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 class="text-2xl font-black tracking-tight text-white">مدیریت منابع داده</h1>
        <p class="mt-2 text-sm text-gray-400">منابع داده را اینجا مدیریت کنید و هنگام ساخت کوئری، منبع موردنظر را انتخاب کنید.</p>
      </header>
      <p v-if="message" role="status" class="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm font-medium text-emerald-200">{{ message }}</p>
      <section ref="formPanel" class="scroll-mt-4 rounded-2xl border border-white/15 bg-[#211e28]/95 shadow-2xl shadow-black/20">
        <button type="button" class="flex w-full items-center justify-between gap-3 px-5 py-4 text-right sm:px-8"
          :aria-expanded="formOpen" aria-controls="source-form" :disabled="busy" @click="toggleForm">
          <span class="flex items-center gap-3">
            <span aria-hidden="true" class="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300"><span :class="formOpen ? 'rotate-180' : ''" class="transition-transform">⌄</span></span>
            <span class="text-lg font-bold text-white">{{ editingSource ? 'ویرایش منبع داده' : 'ثبت منبع داده' }}</span>
          </span>
        </button>
        <div v-show="formOpen" id="source-form" class="border-t border-white/10 px-5 pb-6 pt-5 sm:px-8">
          <form class="space-y-6" @submit.prevent="saveSource">
            <p v-if="error" role="alert" class="rounded-xl border border-rose-400/30 bg-rose-500/10 p-4 text-sm text-rose-200">{{ error }}</p>
            <p v-if="opening" role="status" class="text-sm text-gray-300">در حال دریافت جزئیات منبع…</p>
            <fieldset :disabled="busy" class="grid min-w-0 gap-4 sm:grid-cols-2">
              <label class="block space-y-2">
                <span class="block text-sm font-semibold text-gray-100">نوع اتصال</span>
                <select v-model="form.source_kind" :disabled="!!editingSource" class="form-control" @change="form.password = ''">
                  <option value="DATABASE">اتصال مستقیم به دیتابیس</option>
                  <option value="HTTP_SERVICE">سرویس HTTP / API</option>
                </select>
              </label>
              <label v-if="!isService" class="block space-y-2">
                <span class="block text-sm font-semibold text-gray-100">نوع پایگاه داده</span>
                <select v-model="form.db_type" :disabled="!!editingSource" class="form-control" dir="ltr" @change="form.port = {postgresql:5432,mssql:1433,oracle:1521}[form.db_type]">
                  <option value="postgresql">PostgreSQL</option>
                  <option value="mssql">SQL Server</option>
                  <option value="oracle">Oracle</option>
                </select>
              </label>
              <label v-for="field in fields" :key="field.key" class="block space-y-2">
                <span class="block text-sm font-semibold text-gray-100">{{ field.key === 'database' && form.db_type === 'oracle' ? (form.oracle_mode === 'sid' ? 'SID' : 'Service Name') : field.label }} <span class="text-rose-400">*</span></span>
                <input v-model.trim="form[field.key]" type="text" required :maxlength="field.max" :pattern="field.pattern" :dir="field.ltr ? 'ltr' : 'rtl'"
                  :placeholder="field.hint" :spellcheck="!field.ltr" autocomplete="off" class="form-control" />
              </label>
              <label v-if="!isService && form.db_type === 'oracle'">نوع شناسه Oracle<select v-model="form.oracle_mode" class="form-control"><option value="service">Service Name</option><option value="sid">SID</option></select></label>
              <label v-if="!isService" class="block space-y-2">
                <span class="block text-sm font-semibold text-gray-100">پورت <span class="text-rose-400">*</span></span>
                <input v-model.number="form.port" type="number" dir="ltr" required min="1" max="65535" step="1" class="form-control" />
              </label>
              <label v-if="!isService" class="block space-y-2">
                <span class="block text-sm font-semibold text-gray-100">رمز عبور <span v-if="!editingSource" class="text-rose-400">*</span></span>
                <input v-model="form.password" type="password" dir="ltr" :required="!editingSource" maxlength="255" autocomplete="new-password" class="form-control"
                  :placeholder="editingSource ? 'برای حفظ رمز فعلی خالی بگذارید' : ''" />
              </label>
              <template v-if="isService">
                <label class="space-y-2 sm:col-span-2">آدرس کامل سرویس *
                  <input v-model.trim="service.url" type="url" required class="form-control" dir="ltr" placeholder="http://127.0.0.1:8011/v1/sales" />
                </label>
                <label>روش درخواست<select v-model="service.method" class="form-control"><option>GET</option><option>POST</option></select></label>
                <label>مهلت پاسخ (ثانیه)<input v-model.number="service.timeout" type="number" min="1" max="60" required class="form-control" /></label>
                <label>احراز هویت<select v-model="service.auth_type" class="form-control">
                  <option value="none">بدون احراز هویت</option><option value="bearer">Bearer Token</option><option value="basic">نام کاربری و رمز (Basic)</option><option value="api_key">کلید API در هدر</option>
                </select></label>
                <label v-if="service.auth_type === 'basic'">نام کاربری<input v-model="service.auth_username" required class="form-control" dir="ltr" autocomplete="off" /></label>
                <label v-if="service.auth_type === 'api_key'">نام هدر کلید<input v-model="service.auth_header" required class="form-control" dir="ltr" /></label>
                <label v-if="service.auth_type !== 'none'">{{ service.auth_type === 'basic' ? 'رمز عبور' : 'توکن / کلید' }}
                  <input v-model="credential" type="password" :required="!hasCredential" class="form-control" dir="ltr" autocomplete="new-password" :placeholder="hasCredential ? 'برای حفظ مقدار قبلی خالی بگذارید' : ''" />
                </label>
                <label>مسیر ردیف‌ها در پاسخ<input v-model.trim="service.data_path" class="form-control" dir="ltr" placeholder="data یا result.items" /><small class="text-gray-400">اگر پاسخ مستقیماً آرایه است، خالی بگذارید.</small></label>
                <label>مسیر نام ستون‌ها<input v-model.trim="service.columns_path" class="form-control" dir="ltr" placeholder="columns" /><small class="text-gray-400">خالی: تشخیص خودکار از رکوردها</small></label>
                <div class="space-y-2 sm:col-span-2">
                  <span>هدرهای اضافی</span>
                  <div v-for="(header, index) in serviceHeaders" :key="index" class="flex gap-2">
                    <input v-model="header.name" class="form-control" dir="ltr" placeholder="نام هدر" :readonly="header.stored" />
                    <input v-model="header.value" type="password" class="form-control" dir="ltr" :placeholder="header.stored ? 'خالی = حفظ مقدار قبلی' : 'مقدار'" autocomplete="new-password" />
                    <button type="button" @click="serviceHeaders.splice(index, 1)" aria-label="حذف هدر">حذف</button>
                  </div>
                  <button type="button" :class="editButton" @click="serviceHeaders.push({name: '', value: '', stored: false})">افزودن هدر</button>
                </div>
                <label v-if="service.method === 'POST'" class="sm:col-span-2">بدنهٔ درخواست (JSON)<textarea v-model="bodyText" class="form-control font-mono" dir="ltr" rows="5" /></label>
              </template>
              <label class="flex w-fit cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-medium text-gray-100 transition hover:bg-white/[0.07] sm:col-span-2">
                <input v-model="form.is_active" type="checkbox" class="h-4 w-4 accent-emerald-500" /> فعال باشد
              </label>
            </fieldset>
            <div class="flex flex-wrap gap-3">
              <button type="submit" :disabled="busy" :class="primaryButton">{{ saving ? 'در حال ذخیره...' : editingSource ? 'ذخیره تغییرات' : 'ثبت منبع داده' }}</button>
              <button v-if="editingSource" type="button" :disabled="busy" :class="cancelButton" @click="resetForm">لغو ویرایش</button>
              <button v-if="editingSource" type="button" :disabled="busy" :class="deleteButton" @click="openDelete(editingSource)">حذف منبع داده</button>
            </div>
          </form>
        </div>
      </section>
      <section class="rounded-2xl border border-white/15 bg-[#211e28]/95 p-5 shadow-xl shadow-black/15 sm:p-8">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-lg font-bold text-white">منابع دادهٔ ثبت‌شده</h2>
          <button type="button" :disabled="busy" class="rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10 disabled:opacity-50" @click="loadSources">بازخوانی</button>
        </div>
        <p v-if="loading" role="status" class="text-sm text-gray-300">در حال بارگذاری...</p>
        <p v-else-if="listError" role="alert" class="text-sm text-rose-300">{{ listError }}</p>
        <p v-else-if="!sources.length" class="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-gray-400">هنوز منبع داده ثبت نشده است.</p>
        <ul v-else class="divide-y divide-white/10">
          <li v-for="source in sources" :key="source.source_id" class="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <p class="font-semibold text-gray-100">{{ source.display_name }}</p>
              <p class="mt-1 text-sm text-gray-400">#{{ source.source_id }} · <bdi>{{ source.source_key }}</bdi> · <bdi>{{ source.source_kind === 'HTTP_SERVICE' ? 'سرویس HTTP' : (source.db_type ?? '—') }}</bdi> · {{ source.is_active ? 'فعال' : 'غیرفعال' }}</p>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" :disabled="busy" :class="editButton" @click="testService(source)">آزمایش اتصال</button>
              <button type="button" :disabled="busy" :class="editButton" @click="startEdit(source)">ویرایش</button>
              <button type="button" :disabled="busy" :class="deleteButton" :aria-label="`حذف منبع داده ${source.display_name}`" @click="openDelete(source)">حذف</button>
            </div>
          </li>
        </ul>
      </section>
    </div>
    <dialog ref="deleteDialog" class="delete-dialog" dir="rtl" aria-labelledby="source-delete-title" aria-describedby="source-delete-description"
      :aria-busy="deleting" @cancel.prevent="closeDelete" @click.self="closeDelete">
      <div class="rounded-3xl border border-white/10 bg-[#211e28] p-6 text-right text-slate-100 shadow-2xl sm:p-8">
        <div class="mb-5 flex items-start justify-between gap-4">
          <span class="flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/20 bg-rose-500/10 text-rose-400">
            <svg aria-hidden="true" class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7M14 10v7" /></svg>
          </span>
          <button type="button" aria-label="بستن" :disabled="deleting" @click="closeDelete" class="rounded-lg p-2 text-slate-400 transition hover:bg-white/5 hover:text-white disabled:opacity-40">✕</button>
        </div>
        <h2 id="source-delete-title" class="text-xl font-bold tracking-tight">حذف منبع داده</h2>
        <p id="source-delete-description" class="mt-3 text-sm leading-7 text-slate-400">آیا از حذف منبع زیر مطمئن هستید؟ این عملیات قابل بازگردانی نیست.</p>
        <div class="mt-5 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <p class="break-words text-sm font-semibold text-slate-100">{{ pendingDelete?.display_name }}</p>
          <p class="mt-1 break-all text-xs text-slate-500">#{{ pendingDelete?.source_id }}</p>
        </div>
        <p v-if="deleteError" role="alert" class="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{{ deleteError }}</p>
        <div class="mt-7 flex gap-3 border-t border-white/10 pt-5">
          <button type="button" autofocus :disabled="deleting" @click="closeDelete" class="flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-50">انصراف</button>
          <button type="button" :disabled="deleting" @click="confirmDelete" class="flex-1 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:opacity-60">{{ deleting ? 'در حال حذف...' : 'حذف منبع داده' }}</button>
        </div>
      </div>
    </dialog>
  </main>
</template>

<style scoped>
.delete-dialog { position: fixed; inset: 0; margin: auto; width: min(30rem, calc(100% - 2rem)); padding: 0; border: 0; border-radius: 1.5rem; background: transparent; color-scheme: dark; }
.delete-dialog::backdrop { background: rgba(9, 8, 13, 0.75); backdrop-filter: blur(4px); }
.form-control { width: 100%; border: 1px solid rgba(209, 213, 219, 0.28); border-radius: 0.8rem; background: #302c38; padding: 0.8rem 1rem; color: #f9fafb; font-size: 0.9rem; line-height: 1.6; outline: none; transition: border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease; }
.form-control::placeholder { color: #a8a2b2; }
.form-control:hover { border-color: rgba(209, 213, 219, 0.45); background: #35313e; }
.form-control:focus { border-color: #60a5fa; background: #35313e; box-shadow: 0 0 0 3px rgba(96, 165, 250, 0.2); }
select.form-control { color-scheme: dark; }
</style>
