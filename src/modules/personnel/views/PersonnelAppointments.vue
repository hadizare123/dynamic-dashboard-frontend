<script setup>
import { computed, onMounted, ref } from 'vue'
import { apiFetch } from '../../../api/authApi'

const rows = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = 10
const searchInput = ref('')
const search = ref('')
const sortBy = ref('')
const sortDir = ref('asc')
const selectedId = ref(null)
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const message = ref('')
const editingId = ref(null)
const personnelOptions = ref([])
const positions = ref([])
const personSearch = ref('')
const selectedPersonnel = ref(null)
const form = ref({ hr_c_bpartners_id: '', oc_v_ad_org_id: '', start_date: '', end_date: '' })
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))
const selected = computed(() => rows.value.find(row => row.id === selectedId.value) || null)
const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: '2-digit', day: '2-digit' })

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date)
}

async function request(path, options) {
  const response = await apiFetch(path, options)
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof payload.detail === 'string' ? payload.detail : 'درخواست انجام نشد.')
  return payload
}

async function loadOptions(query = '') {
  const payload = await request(`/api/personnel/appointments/options?personnel_search=${encodeURIComponent(query)}`)
  personnelOptions.value = payload.personnel || []
  positions.value = payload.positions || []
}

async function searchPersonnel() {
  error.value = ''
  try {
    await loadOptions(personSearch.value.trim())
    if (personnelOptions.value.length === 1) selectPersonnel(personnelOptions.value[0])
  } catch (exception) {
    error.value = exception.message
  }
}

function selectPersonnel(person) {
  selectedPersonnel.value = person
  form.value.hr_c_bpartners_id = person.hr_c_bpartners_id
  personSearch.value = `${person.person_identifier} — ${person.person_name} ${person.person_family}`
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const params = new URLSearchParams({ page: String(page.value), page_size: String(pageSize), search: search.value })
    if (sortBy.value) {
      params.set('sort_by', sortBy.value)
      params.set('sort_dir', sortDir.value)
    }
    const payload = await request(`/api/personnel/appointments?${params}`)
    total.value = payload.total || 0
    if (page.value > Math.max(1, Math.ceil(total.value / pageSize))) {
      page.value = Math.max(1, Math.ceil(total.value / pageSize))
      return load()
    }
    rows.value = payload.items || []
    if (selectedId.value !== null && !rows.value.some(row => row.id === selectedId.value)) selectedId.value = null
  } catch (exception) {
    rows.value = []
    total.value = 0
    error.value = exception.message || 'دریافت انتصابات انجام نشد.'
  } finally {
    loading.value = false
  }
}

function submitSearch() {
  search.value = searchInput.value.trim()
  page.value = 1
  selectedId.value = null
  load()
}

function sort(column) {
  if (sortBy.value === column) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  else { sortBy.value = column; sortDir.value = 'asc' }
  page.value = 1
  load()
}

function reset() {
  editingId.value = null
  selectedPersonnel.value = null
  personSearch.value = ''
  form.value = { hr_c_bpartners_id: '', oc_v_ad_org_id: '', start_date: '', end_date: '' }
  error.value = ''
}

function edit(row = selected.value) {
  if (!row) return
  editingId.value = row.id
  selectedId.value = row.id
  selectedPersonnel.value = { hr_c_bpartners_id: row.hr_c_bpartners_id, person_identifier: row.personnel_identifier, person_name: row.person_name, person_family: row.person_family }
  personSearch.value = `${row.personnel_identifier} — ${row.person_name} ${row.person_family}`
  form.value = { hr_c_bpartners_id: row.hr_c_bpartners_id, oc_v_ad_org_id: row.oc_v_ad_org_id, start_date: row.start_date || '', end_date: row.end_date || '' }
  error.value = ''
  message.value = ''
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function save() {
  error.value = ''
  message.value = ''
  if (!form.value.hr_c_bpartners_id || !form.value.oc_v_ad_org_id || !form.value.start_date) {
    error.value = 'پرسنل، پست سازمانی و تاریخ شروع الزامی هستند.'
    return
  }
  busy.value = true
  try {
    const updating = editingId.value !== null
    const payload = await request(`/api/personnel/appointments${updating ? `/${editingId.value}` : ''}`, {
      method: updating ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form.value, hr_c_bpartners_id: Number(form.value.hr_c_bpartners_id), oc_v_ad_org_id: Number(form.value.oc_v_ad_org_id), end_date: form.value.end_date || null }),
    })
    await load()
    selectedId.value = payload.id
    reset()
    message.value = updating ? 'انتصاب ویرایش شد.' : 'انتصاب ثبت شد.'
  } catch (exception) {
    error.value = exception.message || 'ثبت انتصاب انجام نشد.'
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!selected.value) return
  const appointmentId = selected.value.id
  busy.value = true
  error.value = ''
  try {
    await request(`/api/personnel/appointments/${appointmentId}`, { method: 'DELETE' })
    selectedId.value = null
    if (editingId.value === appointmentId) reset()
    await load()
    message.value = 'انتصاب حذف شد.'
  } catch (exception) {
    error.value = exception.message || 'حذف انتصاب انجام نشد.'
  } finally {
    busy.value = false
  }
}

onMounted(async () => {
  try { await loadOptions() } catch (exception) { error.value = exception.message }
  await load()
})
</script>

<template>
  <section class="appointments-page">
    <div class="appointment-heading"><div><h2>انتصابات پرسنلی</h2><p>ثبت و مدیریت پست سازمانی هر پرسنل با تاریخ اعتبار</p></div><span class="readiness">{{ total.toLocaleString('fa-IR') }} رکورد</span></div>
    <section class="appointment-panel appointment-form-panel">
      <div class="panel-title"><h3>{{ editingId === null ? 'ثبت انتصاب جدید' : 'ویرایش انتصاب' }}</h3><span class="required-note">فیلدهای ستاره‌دار الزامی هستند</span></div>
      <form class="appointment-form" @submit.prevent="save">
        <label>پرسنل <span>*</span><div class="lookup-row"><input v-model="personSearch" type="search" placeholder="شماره، نام یا نام خانوادگی؛ سپس جست‌وجو" @keydown.enter.prevent="searchPersonnel"><button type="button" @click="searchPersonnel">جست‌وجو</button></div></label>
        <div v-if="personnelOptions.length && !selectedPersonnel" class="lookup-options"><button v-for="person in personnelOptions" :key="person.hr_c_bpartners_id" type="button" @click="selectPersonnel(person)">{{ person.person_identifier }} — {{ person.person_name }} {{ person.person_family }}</button></div>
        <label>پست سازمانی <span>*</span><select v-model="form.oc_v_ad_org_id"><option value="">انتخاب پست سازمانی</option><option v-for="position in positions" :key="position.oc_v_ad_org_id" :value="position.oc_v_ad_org_id">{{ position.name }}{{ position.ucode ? ` (${position.ucode})` : '' }}</option></select></label>
        <label>تاریخ شروع <span>*</span><input v-model="form.start_date" type="date" required></label>
        <label>تاریخ پایان<input v-model="form.end_date" type="date"></label>
        <div class="form-actions"><button class="primary" type="submit" :disabled="busy">{{ editingId === null ? 'ثبت انتصاب' : 'ثبت تغییرات' }}</button><button v-if="editingId !== null" type="button" :disabled="busy" @click="reset">انصراف</button></div>
      </form>
    </section>
    <p v-if="error" class="error-message" role="alert">{{ error }}</p><p v-if="message" class="success-message" role="status">{{ message }}</p>
    <section class="appointment-panel">
      <div class="panel-title"><div><h3>فهرست انتصابات</h3><span>برای ویرایش یک ردیف را انتخاب کنید</span></div><button type="button" class="refresh" @click="load">بازخوانی</button></div>
      <div class="appointment-search"><input v-model="searchInput" type="search" placeholder="جست‌وجو در شماره، نام، پست یا کد پست" @keydown.enter.prevent="submitSearch"><button type="button" @click="submitSearch">جست‌وجو</button></div>
      <div class="appointment-table-wrap"><table><thead><tr><th>ردیف</th><th><button type="button" @click="sort('personnel_identifier')">شماره پرسنلی ↕</button></th><th><button type="button" @click="sort('person_name')">نام و نام خانوادگی ↕</button></th><th><button type="button" @click="sort('position_name')">پست سازمانی ↕</button></th><th><button type="button" @click="sort('start_date')">تاریخ شروع ↕</button></th><th>تاریخ پایان</th></tr></thead><tbody><tr v-for="(row, index) in rows" :key="row.id" tabindex="0" :class="{ selected: selectedId === row.id }" @click="selectedId = row.id" @keydown.enter.prevent="selectedId = row.id"><td>{{ ((page - 1) * pageSize + index + 1).toLocaleString('fa-IR') }}</td><td>{{ row.personnel_identifier }}</td><td>{{ row.person_name }} {{ row.person_family }}</td><td>{{ row.position_name }}<small v-if="row.position_code">{{ row.position_code }}</small></td><td>{{ formatDate(row.start_date) }}</td><td>{{ formatDate(row.end_date) }}</td></tr><tr v-if="!rows.length"><td colspan="6" class="empty">{{ loading ? 'در حال دریافت...' : 'انتصابی پیدا نشد.' }}</td></tr></tbody></table></div>
      <div class="table-actions"><button type="button" :disabled="!selected || busy" @click="edit()">ویرایش</button><button type="button" class="danger" :disabled="!selected || busy" @click="remove">حذف</button><span>{{ total.toLocaleString('fa-IR') }} رکورد</span><button type="button" :disabled="page <= 1" @click="page--; load()">قبلی</button><span>صفحه {{ page.toLocaleString('fa-IR') }} از {{ pageCount.toLocaleString('fa-IR') }}</span><button type="button" :disabled="page >= pageCount" @click="page++; load()">بعدی</button></div>
    </section>
  </section>
</template>

<style scoped>
.appointments-page { color: var(--skin-text, #eef2ff); }
.appointment-heading, .panel-title, .table-actions { display:flex; align-items:center; justify-content:space-between; gap:14px; }
.appointment-heading { margin-bottom:18px; } h2,h3,p { margin:0; } .appointment-heading h2 { font-size:1.25rem; } .appointment-heading p,.panel-title span { margin-top:5px; color:var(--skin-muted,#aab4ca); font-size:.78rem; }
.readiness { padding:7px 12px; border:1px solid var(--skin-line,#525b72); border-radius:999px; color:var(--skin-accent,#93c5fd); font-size:.78rem; }
.appointment-panel { margin-top:16px; padding:18px; border:1px solid var(--skin-line,#525b72); border-radius:16px; background:var(--skin-panel,#211f2a); box-shadow:0 14px 32px rgba(0,0,0,.2), inset 0 1px 0 rgba(255,255,255,.05); }
.panel-title { border-bottom:1px solid var(--skin-line,#525b72); padding-bottom:12px; } .panel-title h3 { font-size:1rem; } .required-note { color:#fb7185 !important; }
.appointment-form { display:grid; grid-template-columns:2fr 2fr 1fr 1fr; gap:14px; padding-top:16px; } label { display:block; font-size:.82rem; font-weight:700; } label > span { color:#fb7185; } input,select { width:100%; min-height:42px; margin-top:7px; padding:0 11px; border:1px solid var(--skin-line,#64748b); border-radius:10px; background:var(--skin-field,#15131b); color:inherit; box-shadow:var(--entry-shadow); } .lookup-row { display:flex; gap:8px; } .lookup-row input { flex:1; min-width:0; } button { min-height:38px; padding:0 12px; border:1px solid var(--skin-line,#64748b); border-radius:9px; background:var(--skin-raised,#2b3040); color:inherit; cursor:pointer; font:inherit; } button:hover:not(:disabled) { border-color:var(--skin-accent,#93c5fd); } button:disabled { opacity:.45; cursor:not-allowed; } .primary { border-color:transparent; background:var(--skin-accent,#3566a5); color:white; font-weight:700; } .danger { color:#fb7185; }
.form-actions { display:flex; align-items:end; gap:8px; padding-top:25px; } .lookup-options { grid-column:1 / 3; display:grid; gap:5px; margin-top:-7px; } .lookup-options button { text-align:right; }
.appointment-search { display:flex; gap:8px; margin:16px 0 12px; } .appointment-search input { margin:0; flex:1; } .refresh { min-height:34px; }
.appointment-table-wrap { overflow-x:auto; border:1px solid var(--skin-line,#525b72); border-radius:11px; } table { width:max-content; min-width:100%; border-collapse:collapse; font-size:.8rem; } th,td { min-width:130px; padding:11px; border-left:1px solid var(--skin-line,#525b72); border-bottom:1px solid var(--skin-line,#525b72); text-align:right; white-space:nowrap; } th { background:var(--skin-raised,#2b3040); } th button { width:100%; padding:0; border:0; background:transparent; text-align:right; } tbody tr { background:color-mix(in srgb,var(--skin-text,#eef2ff) 4%,var(--skin-panel,#211f2a)); cursor:pointer; } tbody tr:nth-child(even) { background:color-mix(in srgb,var(--skin-text,#eef2ff) 8%,var(--skin-panel,#211f2a)); } tbody tr:hover,tbody tr.selected { background:color-mix(in srgb,var(--skin-accent,#93c5fd) 28%,var(--skin-panel,#211f2a)); } td small { display:block; color:var(--skin-muted,#aab4ca); font-size:.68rem; } .empty { height:100px; text-align:center; color:var(--skin-muted,#aab4ca); }
.table-actions { justify-content:flex-start; flex-wrap:wrap; margin-top:14px; color:var(--skin-muted,#aab4ca); font-size:.78rem; } .table-actions span:first-of-type { margin-right:auto; } .error-message { margin-top:12px; color:#fb7185; } .success-message { margin-top:12px; color:#10b981; }
@media (max-width:800px) { .appointment-form { grid-template-columns:1fr 1fr; } .lookup-options { grid-column:1 / -1; } } @media (max-width:560px) { .appointment-heading,.panel-title { align-items:flex-start; flex-direction:column; } .appointment-form { grid-template-columns:1fr; } .lookup-options { grid-column:auto; } .form-actions { padding-top:0; } .table-actions span:first-of-type { margin-right:0; } }
</style>
