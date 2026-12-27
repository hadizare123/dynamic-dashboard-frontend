<script setup>
import { computed, onMounted, ref } from 'vue'
import { apiFetch } from '../../../api/authApi'
import PersonnelGrid from '../components/PersonnelGrid.vue'
import PersonnelAppointments from './PersonnelAppointments.vue'

const rows = ref([])
const selectedId = ref(null)
const total = ref(0)
const page = ref(1)
const pageSize = 10
const searchInput = ref('')
const search = ref('')
const sortBy = ref('')
const sortDir = ref('asc')
const loading = ref(false)
const error = ref('')
const activeTab = ref('information')
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))
const selected = computed(() => rows.value.find(row => row.id === selectedId.value) || null)
const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'short', timeStyle: 'short' })

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date)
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
    const response = await apiFetch(`/api/personnel/last-command-view?${params}`)
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(typeof payload.detail === 'string' ? payload.detail : 'دریافت اطلاعات پرسنلی انجام نشد.')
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
    error.value = exception.message || 'دریافت اطلاعات پرسنلی انجام نشد.'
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

function selectRow(row) {
  selectedId.value = row.id
}

function sort(column) {
  if (sortBy.value === column) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  else {
    sortBy.value = column
    sortDir.value = 'asc'
  }
  page.value = 1
  load()
}

function goToPage(nextPage) {
  page.value = Math.min(pageCount.value, Math.max(1, nextPage))
  load()
}

onMounted(load)
</script>

<template>
  <section v-if="activeTab === 'personnel' && selectedPersonnel" class="selected-record-details selected-record-details--top">
    <div class="selected-record-details__title">جزئیات رکورد انتخاب‌شده</div>
    <div class="selected-record-details__grid">
      <span>شماره پرسنلی: {{ selectedPersonnel.personnel_number || selectedPersonnel.personnel_no || '—' }}</span>
      <span>نام: {{ selectedPersonnel.name || selectedPersonnel.first_name || '—' }}</span>
      <span>نام خانوادگی: {{ selectedPersonnel.family || selectedPersonnel.last_name || selectedPersonnel.last_name_fa || '—' }}</span>
    </div>
  </section>
  <main class="last-command-page" dir="rtl">
    <header class="page-heading">
      <div>
        <p class="eyebrow">سامانه پرسنلی</p>
        <h1>نمایش اطلاعات پرسنلی</h1>
      </div>
      <span class="view-badge">last_command_view</span>
    </header>

    <nav class="page-tabs" aria-label="بخش‌های اطلاعات پرسنلی">
      <button type="button" :class="{ active: activeTab === 'information' }" @click="activeTab = 'information'">اطلاعات پرسنلی</button>
      <button type="button" :class="{ active: activeTab === 'appointments' }" @click="activeTab = 'appointments'">انتصابات</button>
    </nav>

      <section v-if="activeTab === 'personnel' && selectedPersonnel" class="selected-record-details selected-record-details--above-grid">
        <div class="selected-record-details__title">جزئیات رکورد انتخاب‌شده</div>
        <div class="selected-record-details__grid">
          <span>شماره پرسنلی: {{ selectedPersonnel.personnel_number || selectedPersonnel.personnel_no || '—' }}</span>
          <span>نام: {{ selectedPersonnel.name || selectedPersonnel.first_name || '—' }}</span>
          <span>نام خانوادگی: {{ selectedPersonnel.family || selectedPersonnel.last_name || selectedPersonnel.last_name_fa || '—' }}</span>
        </div>
      </section>
      <PersonnelAppointments v-if="activeTab === 'appointments'" class="personnel-tab-panel" />
    <template v-else>

    <section class="view-panel search-panel" aria-label="جست‌وجوی پرسنل">
      <label for="last-command-search">جست‌وجوی پرسنل</label>
      <div class="search-row">
        <input id="last-command-search" v-model="searchInput" type="search" placeholder="شماره پرسنلی، نام یا نام خانوادگی" @keydown.enter.prevent="submitSearch">
        <button type="button" @click="submitSearch">جست‌وجو</button>
      </div>
      <small>برای اجرای جست‌وجو کلید Enter را بزنید.</small>
    </section>

    <p v-if="error" class="error-message" role="alert">{{ error }}</p>

    <section class="view-panel">
      <div class="section-heading">
        <div>
          <h2>فهرست اطلاعات پرسنلی</h2>
          <span>{{ total.toLocaleString('fa-IR') }} رکورد</span>
        </div>
        <button type="button" class="refresh-button" @click="load">بازخوانی</button>
      </div>
      <PersonnelGrid :rows="rows" :selected-id="selectedId" :sort-by="sortBy" :sort-dir="sortDir" :loading="loading" :page="page" :page-size="pageSize" @select="selectRow" @sort="sort" />
      <div class="pagination">
        <button type="button" :disabled="page <= 1" @click="goToPage(page - 1)">قبلی</button>
        <span>صفحه {{ page.toLocaleString('fa-IR') }} از {{ pageCount.toLocaleString('fa-IR') }}</span>
        <button type="button" :disabled="page >= pageCount" @click="goToPage(page + 1)">بعدی</button>
      </div>
    </section>

    <section v-if="selected" class="view-panel detail-panel" aria-live="polite">
      <div class="section-heading"><div><h2>جزئیات رکورد انتخاب‌شده</h2><span>نمایش فقط‌خواندنی</span></div></div>
      <dl class="detail-grid">
        <div><dt>شماره پرسنلی</dt><dd>{{ selected.person_identifier }}</dd></div>
        <div><dt>نام</dt><dd>{{ selected.person_name }}</dd></div>
        <div><dt>نام خانوادگی</dt><dd>{{ selected.person_family }}</dd></div>
        <div><dt>تصویر پرسنلی</dt><dd>{{ selected.has_image ? 'دارد' : 'ندارد' }}</dd></div>
        <div><dt>تاریخ ایجاد</dt><dd>{{ formatDate(selected.created_at) }}</dd></div>
        <div><dt>تاریخ به‌روزرسانی</dt><dd>{{ formatDate(selected.updated_at) }}</dd></div>
      </dl>
    </section>
    </template>
  </main>
</template>

<style scoped>
.last-command-page { min-height: 100%; padding: 48px clamp(18px, 5vw, 72px); color: var(--skin-text, #eef2ff); background: var(--skin-panel, #17151c); }
.page-heading, .section-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; }
.page-heading { max-width: 1120px; margin: 0 auto 24px; }
.page-heading h1 { margin: 4px 0 8px; font-size: clamp(1.45rem, 3vw, 2.05rem); }
.page-heading p { color: var(--skin-muted, #aab4ca); }
.eyebrow { color: var(--skin-accent, #93c5fd) !important; font-size: .82rem; }
.view-badge { padding: 8px 12px; border: 1px solid var(--skin-line, #525b72); border-radius: 10px; color: var(--skin-muted, #aab4ca); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .75rem; white-space: nowrap; }
.page-tabs { max-width: 1120px; margin: 0 auto 18px; display: flex; gap: 8px; border-bottom: 1px solid var(--skin-line, #525b72); }
.page-tabs button { min-height: 42px; padding: 0 18px; border: 1px solid transparent; border-bottom: 0; border-radius: 10px 10px 0 0; background: transparent; color: var(--skin-muted, #aab4ca); cursor: pointer; font: inherit; font-weight: 700; }
.page-tabs button.active { border-color: var(--skin-line, #525b72); background: var(--skin-panel, #211f2a); color: var(--skin-text, #eef2ff); box-shadow: inset 0 3px 0 var(--skin-accent, #93c5fd); }
.view-panel { max-width: 1120px; margin: 0 auto 20px; padding: 20px; border: 1px solid var(--skin-line, #525b72); border-radius: 16px; background: var(--skin-panel, #211f2a); box-shadow: 0 14px 32px rgba(0,0,0,.2), inset 0 1px 0 rgba(255,255,255,.05); }
.search-panel label { display: block; margin-bottom: 9px; font-weight: 700; }
.search-row { display: flex; gap: 10px; }
.search-row input { flex: 1; min-width: 0; }
.search-row input, .search-row button, .pagination button, .refresh-button { min-height: 42px; border: 1px solid var(--skin-line, #64748b); border-radius: 10px; background: var(--skin-field, #15131b); color: inherit; padding: 0 14px; }
.search-row button, .refresh-button { background: var(--skin-accent, #3566a5); border-color: transparent; cursor: pointer; font-weight: 700; }
.search-panel small, .section-heading span { display: block; margin-top: 8px; color: var(--skin-muted, #aab4ca); font-size: .78rem; }
.section-heading { align-items: center; border-bottom: 1px solid var(--skin-line, #525b72); padding-bottom: 12px; }
.section-heading h2 { margin: 0; font-size: 1.05rem; }
.section-heading span { margin-top: 5px; }
.refresh-button { min-height: 36px; padding: 0 12px; }
.pagination { display: flex; align-items: center; justify-content: center; gap: 14px; margin-top: 16px; color: var(--skin-muted, #aab4ca); }
.pagination button { cursor: pointer; }
.pagination button:disabled { opacity: .45; cursor: not-allowed; }
.error-message { max-width: 1120px; margin: 0 auto 18px; color: #fb7185; }
.detail-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 16px 0 0; }
.detail-grid div { padding: 13px; border: 1px solid var(--skin-line, #525b72); border-radius: 11px; background: color-mix(in srgb, var(--skin-raised, #2a2935) 75%, transparent); }
.detail-grid dt { color: var(--skin-muted, #aab4ca); font-size: .78rem; }
.detail-grid dd { margin: 6px 0 0; font-weight: 700; }
@media (max-width: 700px) { .page-heading, .section-heading { flex-direction: column; } .search-row { flex-direction: column; } .detail-grid { grid-template-columns: 1fr; } }
</style>
