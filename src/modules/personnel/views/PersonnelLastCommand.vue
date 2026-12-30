<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { apiFetch } from '../../../api/authApi'
import UiModal from '../../../shared/ui/UiModal.vue'

const router = useRouter()
const selected = ref(null)
const searchResults = ref([])
const searchTotal = ref(0)
const searchPage = ref(1)
const pageSize = 10
const searchInput = ref('')
const searchTerm = ref('')
const loading = ref(false)
const error = ref('')
const pickerOpen = ref(false)
const pageCount = computed(() => Math.max(1, Math.ceil(searchTotal.value / pageSize)))
const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'short', timeStyle: 'short' })
let requestVersion = 0

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date)
}

async function searchPersonnel(nextPage = 1) {
  const term = pickerOpen.value ? searchTerm.value : searchInput.value.trim()
  if (!term) {
    error.value = 'نام، نام خانوادگی یا شماره پرسنلی را وارد کنید.'
    return
  }
  if (!pickerOpen.value) selected.value = null
  const version = ++requestVersion
  loading.value = true
  error.value = ''
  try {
    const params = new URLSearchParams({ page: String(nextPage), page_size: String(pageSize), search: term })
    const response = await apiFetch(`/api/personnel/last-command-view?${params}`)
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(typeof payload.detail === 'string' ? payload.detail : 'دریافت اطلاعات پرسنلی انجام نشد.')
    if (version !== requestVersion) return
    searchTerm.value = term
    searchPage.value = nextPage
    searchTotal.value = payload.total || 0
    searchResults.value = payload.items || []
    if (searchTotal.value === 1 && searchResults.value.length === 1) {
      selectResult(searchResults.value[0])
    } else if (searchTotal.value > 1) {
      pickerOpen.value = true
    } else {
      pickerOpen.value = false
      error.value = 'پرسنلی با این مشخصات پیدا نشد.'
    }
  } catch (exception) {
    if (version === requestVersion) error.value = exception.message || 'دریافت اطلاعات پرسنلی انجام نشد.'
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

function selectResult(person) {
  selected.value = person
  pickerOpen.value = false
}

function openAppointments() {
  const id = Number(selected.value?.id)
  if (!Number.isSafeInteger(id) || id < 1) return
  router.push({ name: 'personnel-appointments', params: { personnelId: id } })
}

onBeforeUnmount(() => { requestVersion++ })
</script>

<template>
  <main class="last-command-page" dir="rtl">
    <header class="page-heading">
      <div>
        <p class="eyebrow">سامانه پرسنلی</p>
        <h1>نمایش اطلاعات پرسنلی</h1>
      </div>
      <span class="view-badge">last_command_view</span>
    </header>

    <div class="personnel-layout">
      <section class="personnel-content">
        <form class="view-panel search-panel" @submit.prevent="searchPersonnel()">
          <label for="last-command-search">جست‌وجوی پرسنل</label>
          <div class="search-row">
            <input id="last-command-search" v-model="searchInput" type="search" autocomplete="off" placeholder="نام، نام خانوادگی یا شماره پرسنلی" :disabled="loading" @input="selected = null" />
            <button type="submit" :disabled="loading">{{ loading ? 'در حال جست‌وجو...' : 'جستجو' }}</button>
          </div>
          <small>برای اجرای جستجو کلید Enter را بزنید.</small>
        </form>

        <p v-if="error && !pickerOpen" class="error-message" role="alert">{{ error }}</p>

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

      </section>

      <aside class="personnel-actions" aria-label="عملیات پرسنل">
        <div class="personnel-actions-heading">
          <span class="personnel-actions-icon" aria-hidden="true">↗</span>
          <div>
            <h2>عملیات پرسنل</h2>
            <p>دسترسی سریع به عملیات رکورد انتخاب‌شده</p>
          </div>
        </div>
        <button class="personnel-action-button" type="button" :disabled="!selected" :aria-disabled="!selected" @click="openAppointments">
          <span class="personnel-action-button-icon" aria-hidden="true">▤</span>
          <span>ورود به انتصابات</span>
        </button>
        <p class="personnel-action-hint">برای ورود به انتصابات، ابتدا یک پرسنل انتخاب کنید.</p>
      </aside>
    </div>
    <UiModal :open="pickerOpen" :busy="loading" title="انتخاب پرسنل" description="چند پرسنل پیدا شد؛ یک مورد را انتخاب کنید." dismiss-on-backdrop @update:open="pickerOpen = $event">
      <div class="lookup-options">
        <button v-for="person in searchResults" :key="person.id" type="button" :disabled="loading" @click="selectResult(person)">{{ person.person_identifier }} — {{ person.person_name }} {{ person.person_family }}</button>
      </div>
      <p v-if="error" class="error-message" role="alert">{{ error }}</p>
      <div v-if="pageCount > 1" class="pagination">
        <button type="button" :disabled="searchPage <= 1 || loading" @click="searchPersonnel(searchPage - 1)">قبلی</button>
        <span>{{ searchPage.toLocaleString('fa-IR') }} از {{ pageCount.toLocaleString('fa-IR') }}</span>
        <button type="button" :disabled="searchPage >= pageCount || loading" @click="searchPersonnel(searchPage + 1)">بعدی</button>
      </div>
    </UiModal>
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
.personnel-layout { max-width: 1320px; margin: 0 auto; display: grid; grid-template-columns: 220px minmax(0, 1fr); grid-template-areas: 'menu content'; gap: 20px; direction: ltr; align-items: start; }
.personnel-content, .personnel-actions { direction: rtl; }
.personnel-content { grid-area: content; min-width: 0; }
.personnel-actions { grid-area: menu; position: sticky; top: 24px; padding: 16px; border: 1px solid var(--skin-line, #525b72); border-radius: 14px; background: var(--skin-panel, #211f2a); box-shadow: 0 14px 32px rgba(0,0,0,.2), inset 0 1px 0 rgba(255,255,255,.05); }
.personnel-actions-heading { display: flex; align-items: flex-start; gap: 10px; padding-bottom: 14px; border-bottom: 1px solid var(--skin-line, #525b72); }
.personnel-actions-heading h2 { margin: 0; font-size: .98rem; }
.personnel-actions-heading p { margin: 5px 0 0; color: var(--skin-muted, #aab4ca); font-size: .75rem; line-height: 1.6; }
.personnel-actions-icon, .personnel-action-button-icon { display: inline-grid; place-items: center; flex: 0 0 auto; border-radius: 9px; color: var(--skin-accent, #93c5fd); background: color-mix(in srgb, var(--skin-accent, #93c5fd) 16%, transparent); }
.personnel-actions-icon { width: 32px; height: 32px; font-size: 1.05rem; }
.personnel-action-button { display: flex; align-items: center; justify-content: flex-start; gap: 9px; width: 100%; min-height: 44px; margin-top: 15px; padding: 0 11px; border: 1px solid var(--skin-line, #64748b); border-radius: 10px; background: var(--skin-field, #15131b); color: var(--skin-text, #eef2ff); cursor: pointer; font: inherit; font-size: .84rem; font-weight: 700; text-align: right; transition: background-color .15s ease, border-color .15s ease, color .15s ease, transform .15s ease; }
.personnel-action-button:hover:not(:disabled) { border-color: var(--skin-accent, #93c5fd); background: color-mix(in srgb, var(--skin-accent, #93c5fd) 14%, var(--skin-field, #15131b)); transform: translateY(-1px); }
.personnel-action-button:focus-visible { outline: 2px solid var(--skin-accent, #93c5fd); outline-offset: 3px; }
.personnel-action-button:disabled { opacity: .5; cursor: not-allowed; }
.personnel-action-button-icon { width: 27px; height: 27px; font-size: .95rem; }
.personnel-action-hint { margin: 10px 2px 0; color: var(--skin-muted, #aab4ca); font-size: .74rem; line-height: 1.7; }
.view-panel { max-width: none; margin: 0 0 20px; padding: 20px; border: 1px solid var(--skin-line, #525b72); border-radius: 16px; background: var(--skin-panel, #211f2a); box-shadow: 0 14px 32px rgba(0,0,0,.2), inset 0 1px 0 rgba(255,255,255,.05); }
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
.lookup-options { display: grid; gap: 8px; }
.lookup-options button { width: 100%; padding: 10px 12px; border: 1px solid var(--skin-line, #64748b); border-radius: 10px; background: var(--skin-field, #15131b); color: var(--skin-text, #eef2ff); font: inherit; text-align: right; cursor: pointer; }
.lookup-options button:focus-visible { outline: 2px solid var(--skin-accent, #93c5fd); outline-offset: 2px; }
.error-message { max-width: 1120px; margin: 0 auto 18px; color: #fb7185; }
.detail-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 16px 0 0; }
.detail-grid div { padding: 13px; border: 1px solid var(--skin-line, #525b72); border-radius: 11px; background: color-mix(in srgb, var(--skin-raised, #2a2935) 75%, transparent); }
.detail-grid dt { color: var(--skin-muted, #aab4ca); font-size: .78rem; }
.detail-grid dd { margin: 6px 0 0; font-weight: 700; }
@media (max-width: 900px) { .personnel-layout { grid-template-columns: 1fr; grid-template-areas: 'content' 'menu'; } .personnel-actions { position: static; } }
@media (max-width: 700px) { .page-heading, .section-heading { flex-direction: column; } .search-row { flex-direction: column; } .detail-grid { grid-template-columns: 1fr; } .personnel-actions { padding: 13px; } .personnel-actions-heading { align-items: center; } .personnel-actions-heading p { display: none; } .personnel-action-button { margin-top: 11px; } }
</style>
