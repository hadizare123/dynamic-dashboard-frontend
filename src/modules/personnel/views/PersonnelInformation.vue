<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { apiFetch, canOpen } from '../../../api/authApi'
import AccessDeleteDialog from '../../../components/AccessDeleteDialog.vue'
import DateParameterFields from '../../../components/dashboard/DateParameterFields.vue'
import UiModal from '../../../shared/ui/UiModal.vue'

const searchInput = ref('')
const searchTerm = ref('')
const searchResults = ref([])
const searchPage = ref(1)
const searchTotal = ref(0)
const searchPageSize = 10
const searchPageCount = computed(() => Math.max(1, Math.ceil(searchTotal.value / searchPageSize)))
const pickerOpen = ref(false)
const selectedId = ref(null)
const editingId = ref(null)
const sexOptions = ref([])
const sexLoading = ref(false)
const form = reactive({ person_name: '', person_family: '', person_identifier: '', fathername: '', sex: '', birthdate: '' })
const birthdateSchema = [{ name: 'birthdate', label: 'تاریخ تولد', required: false }]
const imagePreview = ref('')
const imageChange = ref(undefined)
const imageInput = ref(null)
const imageDragActive = ref(false)
const currentImage = computed(() => viewMode.value ? detailImage.value : imagePreview.value || (editingId.value !== null && imageChange.value === undefined ? detailImage.value : ''))
let imageVersion = 0
const formSection = ref(null)
const viewMode = ref(false)
const detail = ref(null)
const detailLoading = ref(false)
const detailError = ref('')
const detailImage = ref('')
let detailVersion = 0
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const message = ref('')
const pendingDelete = ref(null)
const deleteError = ref('')
const formatNumber = new Intl.NumberFormat('fa-IR').format
let requestVersion = 0

function setFormFromPerson(person) {
  Object.assign(form, {
    person_name: person?.person_name ?? '',
    person_family: person?.person_family ?? '',
    person_identifier: person?.person_identifier ?? '',
    fathername: person?.fathername ?? '',
    sex: person?.sex == null ? '' : String(person.sex),
    birthdate: person?.birthdate ?? '',
  })
}

async function loadSexOptions() {
  sexLoading.value = true
  try {
    const result = await request('/api/personnel/sex-options')
    sexOptions.value = Array.isArray(result) ? result : []
  } catch {
    sexOptions.value = []
  } finally {
    sexLoading.value = false
  }
}

async function request(path, options) {
  const response = await apiFetch(path, options)
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    throw new Error(typeof payload.detail === 'string' ? payload.detail : 'درخواست انجام نشد. اطلاعات را بررسی کنید.')
  }
  return response.status === 204 ? null : response.json()
}

async function searchPersonnel(page = 1) {
  if (editingId.value !== null) {
    error.value = 'برای انتخاب پرسنل دیگر، ابتدا تغییرات را ثبت یا ویرایش را لغو کنید.'
    return
  }
  const term = page === 1 ? searchInput.value.trim() : searchTerm.value
  if (!term) {
    error.value = 'برای جست‌وجو، شماره پرسنلی، نام یا نام خانوادگی را وارد کنید.'
    return
  }
  const version = ++requestVersion
  loading.value = true
  error.value = ''
  message.value = ''
  try {
    const params = new URLSearchParams({ page: String(page), page_size: String(searchPageSize), search: term })
    const result = await request(`/api/personnel?${params}`)
    if (version !== requestVersion) return
    searchTerm.value = term
    searchPage.value = page
    searchTotal.value = result.total
    searchResults.value = result.items
    if (result.total === 1 && result.items.length === 1) {
      pickerOpen.value = false
      await openDetail(result.items[0], false)
    } else if (result.total > 1) {
      pickerOpen.value = true
    } else {
      pickerOpen.value = false
      error.value = 'پرسنلی با این مشخصات پیدا نشد.'
    }
  } catch (exception) {
    if (version === requestVersion) error.value = exception.message || 'جست‌وجوی پرسنل انجام نشد.'
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

function reset() {
  editingId.value = null
  setFormFromPerson(null)
  clearImagePreview()
  imageChange.value = undefined
  imageDragActive.value = false
  if (imageInput.value) imageInput.value.value = ''
  error.value = ''
}

function clearImagePreview() {
  imageVersion++
  if (imagePreview.value.startsWith('blob:')) URL.revokeObjectURL(imagePreview.value)
  imagePreview.value = ''
}

async function edit(person = detail.value) {
  if (!person) return
  viewMode.value = false
  editingId.value = person.id
  setFormFromPerson(person)
  error.value = ''
  message.value = ''
  clearImagePreview()
  imageChange.value = undefined
  if (imageInput.value) imageInput.value.value = ''
  const version = imageVersion
  if (person.has_image) {
    try {
      const response = await apiFetch(`/api/personnel/${editingId.value}/image`)
      if (!response.ok) throw new Error('دریافت تصویر پرسنل انجام نشد.')
      const blob = await response.blob()
      if (version === imageVersion) imagePreview.value = URL.createObjectURL(blob)
    } catch (exception) {
      if (version === imageVersion) error.value = exception.message
    }
  }
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function clearDetailImage() {
  if (detailImage.value) URL.revokeObjectURL(detailImage.value)
  detailImage.value = ''
}

function closeDetail() {
  detailVersion++
  clearDetailImage()
  detail.value = null
  detailError.value = ''
  detailLoading.value = false
  if (viewMode.value) {
    viewMode.value = false
    reset()
  }
}

async function openDetail(row, scroll = true) {
  if (busy.value && scroll) return
  if (editingId.value !== null) {
    error.value = 'برای انتخاب پرسنل دیگر، ابتدا تغییرات را ثبت یا ویرایش را لغو کنید.'
    return
  }
  reset()
  viewMode.value = true
  selectedId.value = row.id
  clearDetailImage()
  const version = ++detailVersion
  detail.value = null
  detailError.value = ''
  detailLoading.value = true
  await nextTick()
  if (version !== detailVersion) return
  if (scroll) formSection.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  try {
    const person = await request(`/api/personnel/${row.id}`)
    if (version !== detailVersion) return
    detail.value = person
    setFormFromPerson(person)
    if (person.has_image) {
      const response = await apiFetch(`/api/personnel/${person.id}/image`)
      if (!response.ok) throw new Error('دریافت تصویر پرسنل انجام نشد.')
      const blob = await response.blob()
      if (version === detailVersion) detailImage.value = URL.createObjectURL(blob)
    }
  } catch (exception) {
    if (version === detailVersion) detailError.value = exception.message || 'دریافت اطلاعات پرسنل انجام نشد.'
  } finally {
    if (version === detailVersion) detailLoading.value = false
  }
}

function editDetail() {
  if (!detail.value) return
  edit(detail.value)
}

function cancelEdit() {
  reset()
  if (detail.value && detail.value.id === selectedId.value) {
    setFormFromPerson(detail.value)
    viewMode.value = true
  }
}

function newPersonnel() {
  selectedId.value = null
  closeDetail()
  reset()
}

const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'short', timeStyle: 'short' })
function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date)
}

const birthdateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' })
function formatBirthdate(value) {
  if (!value) return '—'
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? '—' : birthdateFormatter.format(date)
}

function setImage(file) {
  if (!file) return
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
    error.value = 'تصویر باید JPEG، PNG یا WebP و حداکثر دو مگابایت باشد.'
    return
  }
  clearImagePreview()
  imagePreview.value = URL.createObjectURL(file)
  imageChange.value = file
  error.value = ''
}

function chooseImage(event) {
  setImage(event.target.files?.[0])
  event.target.value = ''
}

function dropImage(event) {
  imageDragActive.value = false
  if (viewMode.value || busy.value) return
  if (event.dataTransfer?.files.length !== 1) {
    error.value = 'لطفاً یک تصویر انتخاب کنید.'
    return
  }
  setImage(event.dataTransfer.files[0])
}

function removeImage() {
  clearImagePreview()
  imageChange.value = null
  if (imageInput.value) imageInput.value.value = ''
}

function encodeImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(new Error('خواندن تصویر انجام نشد.'))
    reader.readAsDataURL(file)
  })
}

async function save() {
  if (viewMode.value) return
  error.value = ''
  message.value = ''
  if (!form.person_name.trim() || !form.person_family.trim() || !form.person_identifier.trim()) {
    error.value = 'تکمیل نام، نام خانوادگی و شماره پرسنلی الزامی است.'
    return
  }
  busy.value = true
  try {
    const updating = editingId.value !== null
    const payload = { ...form, fathername: form.fathername.trim() || null, sex: form.sex ? Number(form.sex) : null, birthdate: form.birthdate || null }
    if (imageChange.value !== undefined) payload.person_image = imageChange.value === null ? null : await encodeImage(imageChange.value)
    const result = await request(`/api/personnel${updating ? `/${editingId.value}` : ''}`, {
      method: updating ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    reset()
    await openDetail(result, false)
    message.value = updating ? 'اطلاعات پرسنلی ویرایش شد.' : 'اطلاعات پرسنلی ثبت شد.'
  } catch (exception) {
    error.value = exception.message || 'ثبت اطلاعات پرسنلی انجام نشد.'
  } finally {
    busy.value = false
  }
}

async function remove() {
  busy.value = true
  deleteError.value = ''
  try {
    const id = pendingDelete.value.id
    await request(`/api/personnel/${id}`, { method: 'DELETE' })
    if (editingId.value === id) reset()
    pendingDelete.value = null
    selectedId.value = null
    closeDetail()
    reset()
    message.value = 'اطلاعات پرسنلی حذف شد.'
  } catch (exception) {
    deleteError.value = exception.message || 'حذف اطلاعات پرسنلی انجام نشد.'
  } finally {
    busy.value = false
  }
}

function selectSearchResult(person) {
  pickerOpen.value = false
  openDetail(person, false)
}

onBeforeUnmount(() => { requestVersion++; clearImagePreview(); closeDetail() })
onMounted(loadSexOptions)
</script>

<template>
  <main class="personnel-page" dir="rtl">
    <div class="personnel-inner">
      <header class="page-heading"><h1>اطلاعات پرسنلی</h1><p>ثبت و مدیریت اطلاعات پرسنل</p></header>

      <form class="search" @submit.prevent="searchPersonnel()">
        <label for="personnel-search">جست‌وجوی پرسنل</label>
        <input id="personnel-search" v-model="searchInput" type="search" autocomplete="off" placeholder="نام، نام خانوادگی یا شماره پرسنلی" :disabled="loading || busy" />
        <button class="action-button search-button" type="submit" :disabled="loading || busy">{{ loading ? 'در حال جست‌وجو...' : 'جستجو' }}</button>
        <small class="search-hint">برای اجرای جستجو کلید Enter را بزنید</small>
      </form>

      <section v-if="viewMode || canOpen('portal.personnel.information.create') || editingId !== null" ref="formSection" class="panel" aria-label="اطلاعات پرسنلی">
        <form class="panel-body" @submit.prevent="save">
          <p v-if="detailLoading && !detail" role="status">در حال دریافت اطلاعات...</p>
          <p v-if="detailError" class="error" role="alert">{{ detailError }}</p>
          <div class="image-field">
            <span class="image-label">تصویر پرسنلی</span>
            <div class="image-drop" :class="{ 'image-drop-active': imageDragActive && !viewMode && !busy }" @dragenter.prevent="imageDragActive = !viewMode && !busy" @dragover.prevent @dragleave="imageDragActive = false" @drop.prevent="dropImage">
              <button class="image-square" type="button" :disabled="viewMode || busy" :aria-label="viewMode ? 'تصویر پرسنلی' : 'انتخاب تصویر پرسنلی'" aria-describedby="personnel-image-help" @click="imageInput?.click()">
                <img v-if="currentImage" :src="currentImage" alt="تصویر پرسنلی" />
                <svg v-else class="image-placeholder" viewBox="0 0 80 80" fill="none" aria-hidden="true"><circle cx="40" cy="29" r="14" fill="currentColor" opacity=".75"/><path d="M14 70c1-16 11-25 26-25s25 9 26 25" fill="currentColor" opacity=".75"/></svg>
              </button>
              <input v-if="!viewMode" ref="imageInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="chooseImage" />
              <span v-if="!viewMode" id="personnel-image-help" role="tooltip" class="image-help">برای انتخاب کلیک کنید یا تصویر را بکشید و رها کنید. JPEG، PNG یا WebP؛ حداکثر ۲ مگابایت</span>
            </div>
            <small v-if="viewMode" id="personnel-image-help">{{ detailLoading && detail?.has_image && !detailImage ? 'در حال دریافت تصویر...' : detail?.has_image ? 'تصویر پرسنلی' : 'تصویر پیش‌فرض' }}</small>
            <button v-if="!viewMode && currentImage" class="action-button image-remove" type="button" :disabled="busy" @click="removeImage">حذف تصویر</button>
          </div>
          <div class="fields">
            <label>نام <span class="required">*</span><input v-model="form.person_name" :readonly="viewMode" required maxlength="150" autocomplete="given-name" /></label>
            <label>نام خانوادگی <span class="required">*</span><input v-model="form.person_family" :readonly="viewMode" required maxlength="150" autocomplete="family-name" /></label>
            <label>نام پدر<input v-model="form.fathername" :readonly="viewMode" maxlength="150" autocomplete="off" /></label>
            <label>شماره پرسنلی <span class="required">*</span><input v-model="form.person_identifier" :readonly="viewMode" required maxlength="32" inputmode="numeric" /></label>
            <label>جنسیت<select v-model="form.sex" :disabled="viewMode || sexLoading"><option value="">انتخاب کنید</option><option v-for="option in sexOptions" :key="option.id" :value="String(option.id)">{{ option.name }}</option></select></label>
            <div v-if="!viewMode" class="birthdate-field"><DateParameterFields :model-value="form" :schema="birthdateSchema" @update:model-value="Object.assign(form, $event)" /></div>
            <label v-else>تاریخ تولد<input :value="formatBirthdate(detail?.birthdate)" readonly /></label>
          </div>
          <dl v-if="viewMode && detail" class="detail-grid">
            <div><dt>شناسه رکورد</dt><dd>{{ formatNumber(detail.id) }}</dd></div><div><dt>جنسیت</dt><dd>{{ sexOptions.find(option => String(option.id) === String(detail.sex))?.name || '—' }}</dd></div><div><dt>تاریخ تولد</dt><dd>{{ formatBirthdate(detail.birthdate) }}</dd></div><div><dt>کد کاربر ایجادکننده</dt><dd>{{ detail.created_by == null ? '—' : formatNumber(detail.created_by) }}</dd></div><div><dt>تاریخ و زمان ایجاد</dt><dd>{{ formatDate(detail.created_at) }}</dd></div><div><dt>کد کاربر ویرایش‌کننده</dt><dd>{{ detail.updated_by == null ? '—' : formatNumber(detail.updated_by) }}</dd></div><div><dt>تاریخ و زمان ویرایش</dt><dd>{{ formatDate(detail.updated_at) }}</dd></div>
          </dl>
          <div class="actions">
            <button v-if="viewMode && detail && canOpen('portal.personnel.information.update')" data-action="edit" type="button" class="action-button" :disabled="busy" @click="editDetail">ویرایش</button>
            <button v-if="viewMode && detail && canOpen('portal.personnel.information.delete')" data-action="delete" type="button" class="action-button" :disabled="busy" @click="pendingDelete = detail; deleteError = ''">حذف</button>
            <button v-if="viewMode && canOpen('portal.personnel.information.create')" type="button" class="action-button" :disabled="busy" @click="newPersonnel">پرسنل جدید</button>
            <button v-if="!viewMode" type="submit" class="action-button create-button" :disabled="busy">{{ editingId === null ? 'ثبت پرسنل' : 'ثبت تغییرات' }}</button>
            <button v-if="editingId !== null" type="button" class="action-button" :disabled="busy" @click="cancelEdit">انصراف</button>
          </div>
        </form>
      </section>

      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-if="message" class="success" role="status">{{ message }}</p>

      <UiModal :open="pickerOpen" :busy="loading" title="انتخاب پرسنل" description="چند پرسنل پیدا شد؛ یک مورد را انتخاب کنید." dismiss-on-backdrop @update:open="pickerOpen = $event">
        <div class="lookup-options">
          <button v-for="person in searchResults" :key="person.id" type="button" :disabled="loading" @click="selectSearchResult(person)">{{ person.person_identifier }} — {{ person.person_name }} {{ person.person_family }}</button>
        </div>
        <p v-if="pickerOpen && error" class="error" role="alert">{{ error }}</p>
        <div v-if="searchPageCount > 1" class="pagination">
          <span>{{ formatNumber(searchTotal) }} نتیجه</span>
          <div><button type="button" :disabled="searchPage <= 1 || loading" @click="searchPersonnel(searchPage - 1)">قبلی</button><span>{{ formatNumber(searchPage) }} از {{ formatNumber(searchPageCount) }}</span><button type="button" :disabled="searchPage >= searchPageCount || loading" @click="searchPersonnel(searchPage + 1)">بعدی</button></div>
        </div>
      </UiModal>
      <AccessDeleteDialog v-if="pendingDelete" title="حذف اطلاعات پرسنلی" description="آیا از حذف اطلاعات این پرسنل مطمئن هستید؟" :item="`${pendingDelete.person_name} ${pendingDelete.person_family}`" confirm-label="حذف پرسنل" busy-label="در حال حذف..." :busy="busy" :error="deleteError" @confirm="remove" @cancel="pendingDelete = null" />
    </div>
  </main>
</template>

<style scoped>
.personnel-page { min-height: 100vh; padding: 32px clamp(18px, 5vw, 72px); color: var(--skin-text, #e4e8f2); --personnel-panel: var(--skin-panel, #211f2a); --personnel-raised: var(--skin-raised, #283343); --personnel-control: var(--skin-control, #334155); --personnel-field: var(--entry-background, var(--skin-field, #101825)); --personnel-accent: var(--skin-accent, #93c5fd); }
.personnel-inner { width: 100%; }
.page-heading { margin-bottom: 28px; }
.page-heading h1 { margin: 0; font-size: 1.5rem; }
.page-heading p { color: var(--skin-muted, #91a2bc); margin: 8px 0 0; }
.panel { background: linear-gradient(145deg, var(--personnel-panel), color-mix(in srgb, var(--personnel-panel) 82%, var(--personnel-raised))); border: 1px solid var(--skin-line, #444454); border-radius: 16px; margin-bottom: 24px; overflow: hidden; box-shadow: 0 14px 28px rgba(0,0,0,.18), inset 0 1px 0 rgba(255,255,255,.07); }
.panel-heading { padding: 20px 24px; border-bottom: 1px solid var(--skin-line, #444454); background: color-mix(in srgb, var(--personnel-raised) 62%, var(--personnel-panel)); }
.panel-heading h2 { margin: 0; font-size: 1.05rem; }
.panel-body { padding: 24px; }
.fields { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
label { display: flex; flex-direction: column; gap: 8px; font-weight: 600; }
.fields label { display: block; }
.required { color: #f87171; }
input { box-sizing: border-box; width: 100%; border: 1px solid var(--skin-line, #4c5263); border-radius: 9px; padding: 12px; color: var(--skin-text, #e4e8f2); background: var(--personnel-field); box-shadow: var(--entry-shadow, inset 3px 3px 7px rgba(0,0,0,.24)); font: inherit; transition: border-color .18s ease, box-shadow .18s ease, background .18s ease; }
select { box-sizing: border-box; width: 100%; border: 1px solid var(--skin-line, #4c5263); border-radius: 9px; padding: 12px; color: var(--skin-text, #e4e8f2); background: var(--personnel-field); box-shadow: var(--entry-shadow, inset 3px 3px 7px rgba(0,0,0,.24)); font: inherit; }
.fields input { margin-top: 9px; }
.fields select { margin-top: 9px; }
.birthdate-field { min-width: 0; padding-top: 1px; }
.birthdate-field :deep(.date-fields) { min-height: 58px; }
.birthdate-field :deep(.date-field) { max-width: none; width: 100%; }
.image-field { margin-bottom: 24px; max-width: 28rem; }.image-label { display: block; margin-bottom: 8px; font-weight: 600; }.image-field small { display: block; margin-top: 8px; color: var(--skin-muted, #91a2bc); line-height: 1.8; }.image-drop { position: relative; width: fit-content; border-radius: 14px; }.image-help { position: absolute; z-index: 5; top: calc(100% + 8px); right: 0; width: min(280px, 70vw); padding: 10px 12px; border: 1px solid var(--skin-line, #68758c); border-radius: 8px; background: var(--personnel-raised); color: var(--skin-text, #e4e8f2); box-shadow: 0 8px 20px #0005; font-size: .8rem; line-height: 1.8; visibility: hidden; opacity: 0; pointer-events: none; }.image-drop:hover .image-help, .image-drop:focus-within .image-help { visibility: visible; opacity: 1; }.image-square { display: grid; place-items: center; width: 144px; aspect-ratio: 1; overflow: hidden; padding: 0; border: 2px dashed var(--skin-line, #68758c); border-radius: 14px; background: var(--personnel-field); color: var(--skin-muted, #a5b4cb); box-shadow: var(--entry-shadow, inset 3px 3px 9px #0004); cursor: pointer; }.image-square:disabled { opacity: 1; cursor: default; }.image-drop-active .image-square { border-color: var(--personnel-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--personnel-accent) 30%, transparent), var(--entry-shadow); }.image-square img { width: 100%; height: 100%; object-fit: cover; }.image-placeholder { width: 62%; height: 62%; }.image-remove { margin-top: 10px; }
input:focus-visible { border-color: var(--personnel-accent); box-shadow: var(--entry-focus-shadow, 0 0 0 3px color-mix(in srgb, var(--personnel-accent) 25%, transparent)); outline: none; }
button:focus-visible, tr:focus-visible { outline: 2px solid var(--personnel-accent); outline-offset: 2px; }
.actions, .list-actions { display: flex; gap: 8px; margin-top: 22px; }
.action-button, .pagination button, .lookup-options button { cursor: pointer; font: inherit; color: var(--skin-text, #e4e8f2); background: var(--personnel-control); border: 1px solid var(--skin-line, #4c5263); border-radius: 8px; padding: 9px 15px; box-shadow: inset 0 1px 0 rgba(255,255,255,.08), 0 4px 9px rgba(0,0,0,.12); transition: background .18s ease, border-color .18s ease, transform .18s ease; }
.action-button:not(:disabled):hover, .pagination button:not(:disabled):hover, .lookup-options button:not(:disabled):hover { background: color-mix(in srgb, var(--personnel-control) 75%, var(--personnel-accent)); border-color: var(--personnel-accent); transform: translateY(-1px); }
.create-button { background: var(--personnel-accent); border-color: var(--personnel-accent); color: #101825; font-weight: 700; }
button:disabled { cursor: not-allowed; opacity: .5; }
.search { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; box-sizing: border-box; width: 100%; max-width: 640px; margin-bottom: 24px; padding: 10px; border: 1px solid var(--skin-line, #444454); border-radius: 12px; background: color-mix(in srgb, var(--personnel-raised) 58%, var(--personnel-panel)); box-shadow: inset 0 1px 0 rgba(255,255,255,.06), 0 5px 12px rgba(0,0,0,.12); }
.search label { display: flex; align-items: center; gap: 7px; padding: 0 6px; color: var(--skin-text, #e4e8f2); white-space: nowrap; font-size: .85rem; }
.search input { min-width: 0; flex: 1; }
.search-button { min-width: 78px; background: var(--personnel-control); border-color: color-mix(in srgb, var(--personnel-accent) 55%, var(--skin-line, #4c5263)); }
.search-hint { grid-column: 2 / 3; color: var(--skin-muted, #91a2bc); font-size: .7rem; }
.lookup-options { display: grid; gap: 5px; margin-top: 12px; }
.lookup-options button { width: 100%; text-align: right; }
.pagination, .pagination div { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.pagination { margin-top: 16px; color: var(--skin-muted, #91a2bc); }
.error { color: #fb7185; }.success { color: #34d399; }
.detail-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-top: 20px; }.detail-grid div { min-width: 0; padding: 12px; border: 1px solid var(--skin-line, #444454); border-radius: 10px; background: color-mix(in srgb, var(--personnel-field) 82%, var(--personnel-raised)); box-shadow: inset 0 1px 0 rgba(255,255,255,.05); }.detail-grid dt { color: var(--skin-muted, #a5b4cb); font-size: .8rem; }.detail-grid dd { margin: 7px 0 0; overflow-wrap: anywhere; }
@media (max-width: 700px) { .personnel-page { padding: 24px 14px; } .fields { grid-template-columns: 1fr; } .search { grid-template-columns: 1fr auto; } .search label { grid-column: 1 / -1; } .search-hint { grid-column: 1 / -1; } .pagination { flex-wrap: wrap; } }
</style>
