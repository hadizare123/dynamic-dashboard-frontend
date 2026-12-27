<script setup>
import { computed, onMounted, ref } from 'vue'
import { apiFetch } from '../../../api/authApi'
import AccessDeleteDialog from '../../../components/AccessDeleteDialog.vue'
import DateParameterFields from '../../../components/dashboard/DateParameterFields.vue'

const dateSchema = [
  { name: 'start_date', label: 'تاریخ شروع', required: true },
  { name: 'end_date', label: 'تاریخ پایان', required: false },
]
const rows = ref([])
const name = ref('')
const dates = ref({ start_date: '', end_date: '' })
const isCurrent = ref(false)
const editingId = ref(null)
const selectedId = ref(null)
const pendingDelete = ref(null)
const error = ref('')
const deleteError = ref('')
const message = ref('')
const busy = ref(false)
const page = ref(1)
const pageSize = 10
const pageCount = computed(() => Math.max(1, Math.ceil(rows.value.length / pageSize)))
const visibleRows = computed(() => rows.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const selected = computed(() => rows.value.find(row => row.id === selectedId.value))
const formatNumber = new Intl.NumberFormat('fa-IR').format
const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' })
const formatDate = value => value ? dateFormatter.format(new Date(`${value}T00:00:00Z`)) : '—'

async function request(path, options) {
  const response = await apiFetch(path, options)
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    throw new Error(typeof payload.detail === 'string' ? payload.detail : 'اطلاعات واردشده معتبر نیست یا ارتباط با سرور برقرار نشد.')
  }
  return response.status === 204 ? null : response.json()
}

async function load() {
  try {
    rows.value = await request('/api/organization/periods')
    page.value = Math.min(page.value, pageCount.value)
    if (!rows.value.some(row => row.id === selectedId.value)) selectedId.value = null
  } catch (exception) {
    error.value = exception.message || 'دریافت دوره‌ها انجام نشد.'
  }
}

function reset() {
  editingId.value = null
  name.value = ''
  dates.value = { start_date: '', end_date: '' }
  isCurrent.value = false
  error.value = ''
}

function edit() {
  if (!selected.value) return
  const row = selected.value
  editingId.value = row.id
  name.value = row.name ?? ''
  dates.value = { start_date: row.start_date, end_date: row.end_date ?? '' }
  isCurrent.value = row.is_current
  error.value = ''
  message.value = ''
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function save() {
  error.value = ''
  message.value = ''
  if (!name.value.trim()) {
    error.value = 'نام دوره الزامی است.'
    return
  }
  if (!dates.value.start_date) {
    error.value = 'تاریخ شروع الزامی است.'
    return
  }
  if (dates.value.end_date && dates.value.end_date < dates.value.start_date) {
    error.value = 'تاریخ پایان نمی‌تواند پیش از تاریخ شروع باشد.'
    return
  }
  busy.value = true
  try {
    const updating = editingId.value !== null
    const result = await request(`/api/organization/periods${updating ? `/${editingId.value}` : ''}`, {
      method: updating ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.value.trim(), start_date: dates.value.start_date, end_date: dates.value.end_date || null, is_current: isCurrent.value }),
    })
    await load()
    selectedId.value = result.id
    const rowIndex = rows.value.findIndex(row => row.id === result.id)
    if (rowIndex >= 0) page.value = Math.floor(rowIndex / pageSize) + 1
    reset()
    message.value = updating ? 'دوره ویرایش شد.' : 'دوره ثبت شد.'
  } catch (exception) {
    error.value = exception.message || 'ثبت دوره انجام نشد.'
  } finally {
    busy.value = false
  }
}

async function remove() {
  busy.value = true
  deleteError.value = ''
  try {
    await request(`/api/organization/periods/${pendingDelete.value.id}`, { method: 'DELETE' })
    if (editingId.value === pendingDelete.value.id) reset()
    pendingDelete.value = null
    await load()
    message.value = 'دوره حذف شد.'
  } catch (exception) {
    deleteError.value = exception.message || 'حذف دوره انجام نشد.'
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <main class="period-page" dir="rtl">
    <div class="period-inner">
      <header class="page-heading">
        <h1>دوره‌های سازمانی</h1>
        <p>ثبت و مدیریت دوره‌های چارت سازمانی</p>
      </header>

      <section class="panel" aria-labelledby="period-form-title">
        <div class="panel-heading"><h2 id="period-form-title">{{ editingId === null ? 'ثبت دوره جدید' : 'ویرایش دوره' }}</h2></div>
        <form class="panel-body" @submit.prevent="save">
          <label class="name-field">نام دوره <span class="required" aria-hidden="true">*</span>
            <input v-model="name" maxlength="150" type="text" required placeholder="مثلاً دوره سال ۱۴۰۵" />
          </label>
          <div class="period-dates"><DateParameterFields v-model="dates" :schema="dateSchema" /></div>
          <label class="current-field"><input v-model="isCurrent" type="checkbox" /> دوره جاری</label>
          <p v-if="isCurrent" class="hint">با ثبت این دوره، دوره جاری قبلی از حالت جاری خارج می‌شود.</p>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <p v-if="message" class="success" role="status">{{ message }}</p>
          <div class="actions">
            <button data-action="create" class="action-button create-button" type="submit" :disabled="busy">{{ editingId === null ? 'ثبت دوره' : 'ثبت تغییرات' }}</button>
            <button v-if="editingId !== null" class="action-button" type="button" :disabled="busy" @click="reset">انصراف</button>
          </div>
        </form>
      </section>

      <section class="panel" aria-labelledby="period-list-title">
        <div class="panel-heading"><h2 id="period-list-title">دوره‌های ثبت‌شده</h2></div>
        <div class="panel-body">
          <div class="list-actions">
            <button data-action="edit" class="action-button" type="button" :disabled="!selected || busy" @click="edit">ویرایش</button>
            <button data-action="delete" class="action-button" type="button" :disabled="!selected || busy" @click="pendingDelete = selected; deleteError = ''">حذف</button>
            <button class="action-button reload" type="button" :disabled="busy" @click="error = ''; load()">بازخوانی</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>نام دوره</th><th>تاریخ شروع</th><th>تاریخ پایان</th><th>دوره جاری</th></tr></thead>
              <tbody>
                <tr v-for="row in visibleRows" :key="row.id" tabindex="0" :class="{ selected: selectedId === row.id }" :aria-selected="selectedId === row.id" @click="selectedId = row.id" @keydown.enter.prevent="selectedId = row.id" @keydown.space.prevent="selectedId = row.id">
                  <td>{{ row.name || '—' }}</td><td>{{ formatDate(row.start_date) }}</td><td>{{ formatDate(row.end_date) }}</td><td>{{ row.is_current ? 'بله' : 'خیر' }}</td>
                </tr>
                <tr v-if="!visibleRows.length"><td colspan="4" class="empty">دوره‌ای ثبت نشده است.</td></tr>
              </tbody>
            </table>
          </div>
          <div class="pagination"><span>{{ formatNumber(rows.length) }} دوره</span><div><button type="button" :disabled="page <= 1" @click="page--">قبلی</button><span>{{ formatNumber(page) }} از {{ formatNumber(pageCount) }}</span><button type="button" :disabled="page >= pageCount" @click="page++">بعدی</button></div></div>
        </div>
      </section>
    </div>
    <AccessDeleteDialog v-if="pendingDelete" title="حذف دوره سازمانی" description="آیا از حذف این دوره اطمینان دارید؟" :item="pendingDelete.name || formatDate(pendingDelete.start_date)" confirm-label="حذف دوره" busy-label="در حال حذف" :busy="busy" :error="deleteError" @cancel="pendingDelete = null" @confirm="remove" />
  </main>
</template>

<style scoped>
.period-page { --panel:var(--skin-panel,#211e28); --line:var(--skin-line,#504857); --ink:#f1f5f9; --muted:var(--skin-muted,#a2aec2); --field:var(--skin-raised,#302c39); min-height:100dvh; padding:clamp(1.25rem,3vw,3rem); color:var(--ink); }
.period-inner { max-width:64rem; margin:auto; }
.page-heading { margin-bottom:1.5rem; }
.page-heading h1 { font-size:1.5rem; font-weight:700; }
.page-heading p,.hint { margin-top:.5rem; color:var(--muted); font-size:.85rem; }
.panel { margin-bottom:1.5rem; overflow:hidden; border:1px solid var(--line); border-radius:1rem; background:var(--panel); }
.panel-heading { padding:1.2rem 2rem; border-bottom:1px solid var(--line); }
.panel-heading h2 { font-weight:700; font-size:1.05rem; }
.panel-body { padding:1.5rem 2rem; }
.name-field { display:block; font-weight:600; font-size:.9rem; }
.required { color:#fb7185; }
.name-field input { display:block; width:100%; margin-top:.6rem; padding:.75rem 1rem; border:1px solid var(--line); border-radius:.75rem; background:var(--field); color:var(--ink); }
.period-dates { margin-top:1.25rem; }
.name-field input,.period-dates :deep(input) { background:color-mix(in srgb,var(--panel) 82%,#090c13); border-color:color-mix(in srgb,var(--line) 40%,transparent); box-shadow:inset 4px 5px 10px #0008, inset -3px -3px 7px #ffffff0a, 0 1px 0 #ffffff08; transition:box-shadow .18s,border-color .18s; }
.period-dates :deep(.date-calendar-trigger) { box-shadow:inset 2px 3px 6px #0005,inset -2px -2px 5px #ffffff0a; }
.name-field input:focus,.period-dates :deep(input:focus),.period-dates :deep(.date-calendar-trigger:focus-visible) { border-color:var(--skin-accent,#8ecaff); box-shadow:inset 4px 5px 10px #0006, inset -2px -2px 5px #ffffff0a, 0 0 0 3px color-mix(in srgb,var(--system-color,#3887dc) 24%,transparent); }
.current-field { display:flex; align-items:center; gap:.5rem; margin-top:1.25rem; font-size:.9rem; font-weight:600; }
.current-field input { accent-color:#059669; width:1rem; height:1rem; }
.actions,.list-actions { display:flex; align-items:center; gap:.5rem; flex-wrap:wrap; margin-top:1rem; }
.list-actions { margin:0 0 1rem; }
.action-button { border:1px solid var(--line); border-radius:.55rem; padding:.55rem .85rem; font-size:.85rem; font-weight:600; }
.create-button { background:#059669; color:white; }
.reload { margin-right:auto; }
button:disabled { opacity:.45; cursor:not-allowed; }
.error { margin-top:.75rem; color:#fb7185; } .success { margin-top:.75rem; color:#10b981; }
.table-wrap { overflow:auto; border:1px solid var(--line); border-radius:.7rem; }
table { width:100%; border-collapse:collapse; min-width:34rem; font-size:.85rem; }
th,td { text-align:right; padding:.8rem; border-bottom:1px solid var(--line); }
th { background:var(--field); font-weight:700; }
tbody tr:last-child td { border-bottom:0; }
tbody tr:not(:has(.empty)) { cursor:pointer; }
tbody tr.selected { background:color-mix(in srgb, var(--system-color,#3887dc) 30%, var(--panel)); }
tbody tr:focus-visible,button:focus-visible,input:focus-visible { outline:2px solid var(--skin-accent,#8ecaff); outline-offset:2px; }
.empty { text-align:center; color:var(--muted); }
.pagination,.pagination div { display:flex; align-items:center; gap:.7rem; }
.pagination { margin-top:1rem; justify-content:space-between; color:var(--muted); font-size:.8rem; }
:global(:root[data-theme="light"] .period-page) { --panel:var(--light-panel,#faf8ff); --line:color-mix(in srgb,var(--system-color,#64748b) 35%,#a2adbf); --ink:#182440; --muted:#45516a; --field:color-mix(in srgb,var(--panel) 90%,#b8c9df); color-scheme:light; }
:global(:root[data-theme="light"] .period-page .period-dates label span:first-child) { color:#182440; }
:global(:root[data-theme="light"] .period-page .name-field input),:global(:root[data-theme="light"] .period-page .period-dates input) { background:color-mix(in srgb,var(--panel) 86%,#aab9cb); color:#182440; border-color:color-mix(in srgb,var(--line) 65%,transparent); box-shadow:inset 4px 5px 10px #32485c35, inset -3px -3px 7px #ffffffaa, 0 1px 0 #ffffffa0; }
:global(:root[data-theme="light"] .period-page .period-dates .date-calendar-trigger) { box-shadow:inset 2px 3px 6px #32485c30,inset -2px -2px 5px #ffffffa0; }
:global(:root[data-theme="light"] .period-page .name-field input:focus),:global(:root[data-theme="light"] .period-page .period-dates input:focus) { border-color:var(--system-color,#3887dc); box-shadow:inset 4px 5px 10px #32485c30, inset -3px -3px 7px #ffffffaa, 0 0 0 3px color-mix(in srgb,var(--system-color,#3887dc) 25%,transparent); }
@media (max-width:600px) { .panel-heading,.panel-body { padding:1rem; } }
</style>
