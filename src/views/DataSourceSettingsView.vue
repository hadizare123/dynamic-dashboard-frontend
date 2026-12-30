<script setup>
import { computed, onMounted, ref } from 'vue'
import { apiFetch, canManage } from '../api/authApi'

const endpoint = '/api/admin/dashboard/queries/sources'
const can = action => canManage(`dashboard.data_sources.source_${action}`)
const ports = { postgresql: 5432, mssql: 1433, oracle: 1521 }
const rows = ref([])
const draft = ref(null)
const formOpen = ref(false)
const busy = ref(false)
const error = ref('')
const message = ref('')
const db = computed(() => draft.value?.source_kind === 'DATABASE')
let nextHeader = 0

async function request(suffix = '', method = 'GET', payload) {
  const response = await apiFetch(endpoint + suffix, {
    method,
    ...(payload === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'درخواست انجام نشد.')
  return data
}

async function run(action) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  message.value = ''
  try { await action() }
  catch (e) { error.value = e instanceof TypeError ? 'ارتباط با سرور برقرار نشد.' : e.message }
  finally { busy.value = false }
}

async function list() {
  const data = await request('?include_inactive=true')
  if (!Array.isArray(data)) throw new Error('فهرست منابع داده از سرور دریافت نشد.')
  rows.value = data
}

const defaults = () => ({
  source_id: null, display_name: '', source_key: '', source_kind: 'DATABASE', is_active: true,
  db_type: 'postgresql', oracle_mode: 'service', host: '', port: ports.postgresql, database: '', username: '', password: '',
  service_key: 'http', url: '', method: 'GET', auth_type: 'none', auth_username: '', auth_header: 'X-API-Key',
  data_path: 'data', columns_path: 'columns', timeout: 15, bodyText: '', credential: '', headers: [], has_credential: false
})

function start() {
  if (busy.value || !can('create')) return
  error.value = message.value = ''
  draft.value = defaults()
  formOpen.value = true
}

function toggleForm() {
  if (!draft.value) { start(); return }
  formOpen.value = !formOpen.value
}

function addHeader(name = '', saved = false) {
  draft.value.headers.push({ id: ++nextHeader, name, original: saved ? name : null, value: '' })
}

function edit(id) {
  if (!can('update')) return
  return run(async () => {
    const data = await request(`/${id}`)
    if (data?.source_id !== id) throw new Error('جزئیات منبع دریافت نشد.')
    const config = data.service_config ?? {}
    draft.value = { ...defaults(), ...data, ...config, db_type: data.db_type?.toLowerCase() ?? 'postgresql',
      bodyText: config.body == null ? '' : JSON.stringify(config.body, null, 2) }
    for (const name of data.header_names ?? []) addHeader(name, true)
    formOpen.value = true
  })
}

function payload(f) {
  const base = { display_name: f.display_name.trim(), source_key: f.source_key.trim(), source_kind: f.source_kind, is_active: f.is_active }
  if (!base.display_name) throw new Error('نام نمایشی را وارد کنید.')
  if (f.source_kind === 'DATABASE') return { ...base, db_type: f.db_type, oracle_mode: f.oracle_mode,
    host: f.host.trim(), port: f.port, database: f.database.trim(), username: f.username.trim(), ...(f.password ? { password: f.password } : {}) }

  let body = null
  if (f.method === 'POST' && f.bodyText.trim()) {
    try { body = JSON.parse(f.bodyText) } catch { throw new Error('بدنهٔ درخواست باید JSON معتبر باشد.') }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('بدنهٔ درخواست باید یک شیء JSON باشد.')
  }
  const entries = []
  const seen = new Set()
  for (const row of f.headers) {
    const name = row.name.trim()
    if (seen.has(name.toLowerCase())) throw new Error('نام هدرها نباید تکراری باشد.')
    seen.add(name.toLowerCase())
    if (!row.value && row.original !== name) throw new Error('مقدار هدر جدید یا تغییرنام‌داده‌شده را وارد کنید.')
    entries.push([name, row.value || null])
  }
  return { ...base, service_key: f.service_key, service_config: { url: f.url.trim(), method: f.method, auth_type: f.auth_type,
    auth_username: f.auth_type === 'basic' ? f.auth_username : '', auth_header: f.auth_type === 'api_key' ? f.auth_header : 'X-API-Key',
    data_path: f.data_path.trim(), columns_path: f.columns_path.trim(), timeout: f.timeout, body },
    ...(f.auth_type !== 'none' && f.credential ? { credential: f.credential } : {}), headers: Object.fromEntries(entries) }
}

async function refreshAfter(text) {
  message.value = text
  try { await list() } catch { error.value = 'عملیات انجام شد، اما فهرست به‌روز نشد. دکمهٔ بارگیری مجدد را بزنید.' }
}

function save() {
  const f = draft.value
  if (!f || !can(f.source_id ? 'update' : 'create')) return
  return run(async () => {
    await request(f.source_id ? `/${f.source_id}` : '', f.source_id ? 'PUT' : 'POST', payload(f))
    draft.value = null
    formOpen.value = false
    await refreshAfter('منبع داده ذخیره شد.')
  })
}

function test(id) {
  if (!can('test')) return
  return run(async () => {
    const data = await request(`/${id}/test`, 'POST')
    if (!data?.ok) throw new Error('آزمون اتصال ناموفق بود.')
    message.value = data.kind === 'DATABASE' ? 'اتصال دیتابیس برقرار شد.' : `اتصال سرویس برقرار شد؛ تعداد ردیف‌ها: ${data.row_count ?? 0}`
  })
}

function remove(row) {
  if (busy.value || !can('delete') || !window.confirm(`منبع «${row.display_name}» حذف شود؟`)) return
  return run(async () => {
    await request(`/${row.source_id}`, 'DELETE')
    if (draft.value?.source_id === row.source_id) draft.value = null
    await refreshAfter('منبع داده حذف شد.')
  })
}

onMounted(() => { if (can('create')) start(); run(list) })
</script>

<template>
  <main class="sources-page" dir="rtl">
    <header>
      <h1>مدیریت منابع داده</h1>
      <p>اتصال پایگاه داده یا سرویس HTTP را تعریف کنید. کوئری‌ها در صفحهٔ «ساخت کوئری» تنظیم می‌شوند.</p>
    </header>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <p v-if="busy" role="status">در حال انجام درخواست…</p>

    <section v-if="can('create') || draft" class="source-panel source-form-panel">
      <button type="button" class="form-toggle" :disabled="busy" :aria-expanded="formOpen" aria-controls="source-form-panel" @click="toggleForm">
        <span class="toggle-icon" aria-hidden="true">{{ formOpen ? '⌃' : '⌄' }}</span>
        <span><strong>{{ draft?.source_id ? 'ویرایش منبع داده' : 'ثبت منبع دادهٔ جدید' }}</strong><small>{{ formOpen ? 'برای بستن کلیک کنید' : 'برای باز کردن کلیک کنید' }}</small></span>
      </button>
    <form id="source-form-panel" v-show="draft && formOpen" class="source-form" autocomplete="off" @submit.prevent="save">
      <fieldset v-if="draft" :disabled="busy" class="source-grid">
        <label>نام نمایشی<input v-model="draft.display_name" required maxlength="100"></label>
        <label>کلید منبع<input v-model.trim="draft.source_key" required maxlength="50" pattern="[A-Za-z][A-Za-z0-9_]*" dir="ltr"></label>
        <label>نوع منبع<select v-model="draft.source_kind" :disabled="!!draft.source_id"><option value="DATABASE">پایگاه داده</option><option value="HTTP_SERVICE">سرویس HTTP</option></select></label>
        <label class="source-check"><input v-model="draft.is_active" type="checkbox"> فعال</label>
        <template v-if="db">
          <label>نوع پایگاه داده<select v-model="draft.db_type" :disabled="!!draft.source_id" @change="draft.port = ports[draft.db_type]"><option value="postgresql">PostgreSQL</option><option value="mssql">SQL Server</option><option value="oracle">Oracle</option></select></label>
          <label v-if="draft.db_type === 'oracle'">نوع اتصال Oracle<select v-model="draft.oracle_mode"><option value="service">Service Name</option><option value="sid">SID</option></select></label>
          <label>میزبان<input v-model="draft.host" required maxlength="253" dir="ltr"></label>
          <label>پورت<input v-model.number="draft.port" type="number" required min="1" max="65535" dir="ltr"></label>
          <label>{{ draft.db_type === 'oracle' ? (draft.oracle_mode === 'sid' ? 'SID' : 'نام سرویس') : 'نام پایگاه داده' }}<input v-model="draft.database" required maxlength="63" dir="ltr"></label>
          <label>نام کاربری<input v-model="draft.username" required maxlength="100" dir="ltr"></label>
          <label>رمز عبور<input v-model="draft.password" type="password" :required="!draft.source_id" maxlength="255" autocomplete="new-password" dir="ltr"><small v-if="draft.source_id">برای حفظ رمز فعلی، خالی بگذارید. اگر مقصد یا نام کاربری تغییر کرده، رمز را دوباره وارد کنید.</small></label>
        </template>
        <template v-else>
          <label>آدرس سرویس<input v-model="draft.url" type="url" required maxlength="2048" dir="ltr"></label>
          <label>روش درخواست<select v-model="draft.method"><option>GET</option><option>POST</option></select></label>
          <label>احراز هویت<select v-model="draft.auth_type"><option value="none">بدون احراز هویت</option><option value="bearer">Bearer</option><option value="basic">Basic</option><option value="api_key">API Key</option></select></label>
          <label v-if="draft.auth_type === 'basic'">نام کاربری سرویس<input v-model="draft.auth_username" maxlength="150" dir="ltr"></label>
          <label v-if="draft.auth_type === 'api_key'">نام هدر کلید<input v-model.trim="draft.auth_header" required maxlength="100" pattern="[A-Za-z0-9_\-]+" dir="ltr"></label>
          <label v-if="draft.auth_type !== 'none'">{{ draft.auth_type === 'basic' ? 'رمز عبور سرویس' : 'توکن یا کلید سرویس' }}<input v-model="draft.credential" type="password" :required="!draft.has_credential" maxlength="4096" autocomplete="new-password" dir="ltr"><small v-if="draft.has_credential">برای حفظ مقدار قبلی خالی بگذارید. در صورت تغییر آدرس یا تنظیمات احراز هویت، مقدار را دوباره وارد کنید.</small></label>
          <label>مسیر داده در JSON<input v-model="draft.data_path" maxlength="200" dir="ltr"></label>
          <label>مسیر ستون‌ها در JSON<input v-model="draft.columns_path" maxlength="200" dir="ltr"></label>
          <label>مهلت پاسخ (ثانیه)<input v-model.number="draft.timeout" type="number" min="1" max="60" required dir="ltr"></label>
          <label v-if="draft.method === 'POST'" class="wide">بدنهٔ JSON درخواست<textarea v-model="draft.bodyText" rows="4" dir="ltr"></textarea></label>
          <div class="wide headers">
            <button type="button" :disabled="draft.headers.length >= 30" @click="addHeader()">افزودن هدر</button>
            <div v-for="(item, i) in draft.headers" :key="item.id" class="header-row">
              <label>نام هدر<input v-model.trim="item.name" required maxlength="100" pattern="[A-Za-z0-9_\-]+" dir="ltr"></label>
              <label>مقدار هدر<input v-model="item.value" type="password" :required="item.original !== item.name" maxlength="4096" autocomplete="new-password" dir="ltr"><small v-if="item.original">اگر هدر تغییر نکرده، برای حفظ مقدار قبلی خالی بگذارید.</small></label>
              <button type="button" @click="draft.headers.splice(i, 1)">برداشتن هدر</button>
            </div>
          </div>
        </template>
        <div class="source-actions wide"><button type="submit" class="primary">ذخیرهٔ منبع</button><button type="button" @click="draft = null; formOpen = false; error = ''; message = ''">انصراف</button></div>
      </fieldset>
    </form>
    </section>

    <section class="source-panel" aria-labelledby="sources-heading">
      <h2 id="sources-heading">فهرست منابع</h2>
      <div class="source-actions">
        <button v-if="can('create')" type="button" class="primary" :disabled="busy" @click="start">منبع دادهٔ جدید</button>
        <button type="button" :disabled="busy" @click="run(list)">بارگیری مجدد</button>
      </div>
      <p v-if="!rows.length && !busy && !error">هنوز منبع داده‌ای ثبت نشده است.</p>
      <ul v-if="rows.length" class="source-list">
        <li v-for="row in rows" :key="row.source_id">
          <div><strong>{{ row.display_name }}</strong> · <bdi>{{ row.source_key }}</bdi><small>{{ row.source_kind === 'DATABASE' ? row.db_type : 'HTTP' }} · {{ row.is_active ? 'فعال' : 'غیرفعال' }}</small></div>
          <div class="source-actions">
            <button v-if="can('update')" type="button" :disabled="busy" @click="edit(row.source_id)">ویرایش</button>
            <button v-if="can('test')" type="button" :disabled="busy" @click="test(row.source_id)">آزمون اتصال</button>
            <button v-if="can('delete')" type="button" class="danger" :disabled="busy" @click="remove(row)">حذف</button>
          </div>
        </li>
      </ul>
    </section>
  </main>
</template>

<style scoped>
.sources-page { max-width: 68rem; margin-inline: auto; padding: clamp(.75rem, 3vw, 2rem); color: var(--ui-text, #eef2ff); }
h1, h2 { margin-block: 0 .65rem; font-weight: 700; }
h1 { font-size: 1.45rem; }
p, small { color: var(--ui-muted, #cbd5e1); }
small { display: block; }
.source-panel { margin-block-start: 1rem; padding: clamp(.75rem, 3vw, 1.25rem); border: 1px solid var(--ui-line, #526078); border-radius: .85rem; background: var(--ui-surface, #242635); }
.source-form-panel { padding: 0; overflow: hidden; }
button.form-toggle { display: flex; align-items: center; gap: .75rem; width: 100%; padding: 1.25rem; border: 0; border-radius: 0; background: transparent; color: inherit; text-align: right; cursor: pointer; }
.form-toggle strong { display: block; font-size: 1.1rem; }
.form-toggle small { margin-top: .15rem; }
.toggle-icon { display: grid; place-items: center; flex: none; width: 2.25rem; height: 2.25rem; border-radius: .75rem; background: color-mix(in srgb, var(--ui-good, #10b981) 15%, transparent); color: var(--ui-good, #10b981); font-size: 1.25rem; }
.source-form { padding: 1.25rem; border-top: 1px solid var(--ui-line, #526078); }
.source-grid, .header-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap: .85rem; min-width: 0; }
.wide { grid-column: 1 / -1; }
label { display: grid; align-content: start; gap: .3rem; min-width: 0; }
.source-check { display: flex; align-items: center; gap: .5rem; }
input:not([type='checkbox']), select, textarea, button { min-height: 2.6rem; border: 1px solid var(--ui-line, #526078); border-radius: .5rem; padding: .35rem .65rem; background: var(--ui-layer, var(--ui-surface, #1c2030)); color: var(--ui-text, #eef2ff); }
input:not([type='checkbox']), select, textarea { width: 100%; min-width: 0; }
button.primary { background: var(--ui-primary, #2860bf); color: var(--ui-on-solid, white); }
button:disabled { opacity: .65; cursor: not-allowed; }
:focus-visible { outline: 2px solid var(--ui-focus, #74abff); outline-offset: 2px; }
.source-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.headers { display: grid; justify-items: start; gap: .65rem; }
.header-row { width: 100%; align-items: start; }
.source-list { list-style: none; padding: 0; margin-block: .75rem 0; }
.source-list li { display: flex; justify-content: space-between; flex-wrap: wrap; gap: .75rem; padding-block: .65rem; border-block-start: 1px solid var(--ui-line, #526078); overflow-wrap: anywhere; }
.error, .danger { color: var(--ui-danger, #fda4af); }
</style>
