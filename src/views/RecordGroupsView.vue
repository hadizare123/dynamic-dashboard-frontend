<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { apiFetch } from '../api/authApi'

const endpoint = '/api/admin/record-groups'
const blank = () => ({ id: null, title: '', formCode: '', ruleText: '' })
const group = ref(blank())
const formTitle = ref('')
const groups = ref([])
const groupPage = ref(1)
const groupsMore = ref(false)
const groupsPending = ref(false)
const listError = ref('')
const busy = ref(false)
const notice = ref('')
const error = ref('')
const dialog = ref(null)
const searchInput = ref(null)
const term = ref('')
const items = ref([])
const page = ref(1)
const hasMore = ref(false)
const loading = ref(false)
const pickerError = ref('')
let pickerRequest
let searchTimer

async function request(path = '', options) {
  const response = await apiFetch(endpoint + path, options)
  if (response.status === 204) return
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) throw new Error(typeof body?.detail === 'string' ? body.detail : 'درخواست انجام نشد. دوباره تلاش کنید.')
  return body
}

function codePointCount(value) { return [...value].length }
function reset() { group.value = blank(); formTitle.value = ''; error.value = ''; notice.value = '' }

async function loadGroups(target = 1) {
  if (groupsPending.value) return
  groupsPending.value = true
  listError.value = ''
  try {
    let result = await request(`?page=${target}`)
    if (!result.items.length && target > 1) result = await request(`?page=${--target}`)
    groups.value = result.items
    groupsMore.value = result.hasMore
    groupPage.value = target
  } catch (e) { listError.value = e.message }
  finally { groupsPending.value = false }
}

async function editGroup(id) {
  busy.value = true
  notice.value = error.value = ''
  try { group.value = await request(`/${id}`); formTitle.value = '' }
  catch (e) { error.value = e.message }
  finally { busy.value = false }
}

async function saveGroup() {
  if (busy.value) return
  error.value = notice.value = ''
  const { id, ...payload } = group.value
  if (!payload.title.trim() || !payload.formCode || !payload.ruleText.trim()) {
    error.value = 'عنوان گروه، فرم و متن محدودیت را وارد کنید.'
    return
  }
  if (codePointCount(payload.ruleText) > 100000) { error.value = 'متن محدودیت بیش از حد طولانی است.'; return }
  busy.value = true
  try {
    await request(id ? `/${id}` : '', {
      method: id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    })
    reset()
    notice.value = 'گروه رکورد ذخیره شد.'
    await loadGroups(id ? groupPage.value : 1)
  } catch (e) { error.value = e.message }
  finally { busy.value = false }
}

async function deleteGroup(id) {
  if (!window.confirm(`گروه رکورد شمارهٔ ${id} حذف شود؟`)) return
  busy.value = true
  notice.value = error.value = ''
  try {
    await request(`/${id}`, { method: 'DELETE' })
    if (id === group.value.id) reset()
    notice.value = 'گروه رکورد حذف شد.'
    await loadGroups(groupPage.value)
  } catch (e) { error.value = e.message }
  finally { busy.value = false }
}

function stopPicker() { clearTimeout(searchTimer); pickerRequest?.abort() }
function startPickerRequest() {
  stopPicker()
  pickerRequest = new AbortController()
  pickerError.value = ''
  loading.value = true
  return pickerRequest.signal
}

async function loadPicker(target = 1) {
  const signal = startPickerRequest()
  const params = new URLSearchParams({ q: term.value, page: target })
  try {
    const result = await request(`/forms?${params}`, { signal })
    if (signal.aborted) return
    items.value = result.items
    page.value = target
    hasMore.value = result.hasMore
  } catch (e) { if (!signal.aborted) pickerError.value = e.message }
  finally { if (!signal.aborted) loading.value = false }
}

function search() {
  stopPicker()
  items.value = []
  hasMore.value = false
  page.value = 1
  pickerError.value = ''
  loading.value = true
  searchTimer = setTimeout(() => loadPicker(), 250)
}

function openPicker() {
  term.value = ''
  items.value = []
  hasMore.value = false
  page.value = 1
  dialog.value.showModal()
  searchInput.value?.focus()
  loadPicker()
}

function chooseForm(item) {
  group.value.formCode = item.code
  formTitle.value = item.title
  dialog.value.close()
}

onMounted(() => loadGroups())
onBeforeUnmount(stopPicker)
</script>

<template>
  <section class="record-settings py-7" dir="rtl">
    <h1 class="mb-4 text-xl font-bold">گروه رکوردها</h1>
    <form class="panel grid gap-4" @submit.prevent="saveGroup">
      <h2 class="font-bold">{{ group.id ? `ویرایش گروه شمارهٔ ${group.id}` : 'تعریف گروه رکورد' }}</h2>
      <label class="grid gap-2">
        <span>عنوان گروه رکورد <span class="required-mark" aria-hidden="true">*</span></span>
        <input v-model="group.title" type="text" maxlength="200" required :disabled="busy" placeholder="مثلاً رکوردهای ثبت‌شده توسط کاربر" />
      </label>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" :disabled="busy" @click="openPicker">انتخاب فرم <span class="required-mark" aria-hidden="true">*</span></button>
        <span v-if="formTitle">{{ formTitle }}</span>
        <code v-if="group.formCode" dir="ltr" class="break-all">{{ group.formCode }}</code>
      </div>
      <label class="grid gap-2">
        <span>متن محدودیت رکورد <span class="required-mark" aria-hidden="true">*</span></span>
        <textarea v-model="group.ruleText" rows="6" required :disabled="busy" aria-describedby="record-rule-note" />
      </label>
      <p v-if="group.formCode === 'archive.documents'" id="record-rule-note" class="hint">
        شرط برای پرونده‌های پرسنل اعمال می‌شود؛ نمونه: <code dir="ltr">user_id = @user_id@</code>.
        فقط عبارت شرط پس از WHERE را وارد کنید؛ چند گروه با OR ترکیب می‌شوند.
      </p>
      <p v-else id="record-rule-note" class="hint">برای این فرم، متن فقط ذخیره می‌شود و هنوز بر دسترسی رکوردها اثر ندارد.</p>
      <div class="flex flex-wrap gap-2">
        <button data-action="create" type="submit" class="primary" :disabled="busy || groupsPending">{{ group.id ? 'ذخیرهٔ تغییرات' : 'ثبت گروه' }}</button>
        <button type="button" :disabled="busy" @click="reset">{{ group.id ? 'لغو ویرایش' : 'پاک کردن فرم' }}</button>
      </div>
    </form>
    <p v-if="error" role="alert" class="mt-3 error">{{ error }}</p>
    <p v-if="notice" role="status" class="mt-3">{{ notice }}</p>
    <section class="panel mt-5">
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-bold">گروه‌های ثبت‌شده</h2>
        <button type="button" :disabled="busy || groupsPending" @click="loadGroups(groupPage)">بازخوانی</button>
      </div>
      <p v-if="listError" class="error" role="alert">{{ listError }}</p>
      <p v-else-if="groupsPending" role="status">در حال دریافت گروه‌ها…</p>
      <p v-else-if="!groups.length" class="hint">هنوز گروهی ثبت نشده است.</p>
      <ul class="divide-y divide-slate-500/30">
        <li v-for="row in groups" :key="row.id" class="flex flex-wrap items-center gap-2 py-2">
          <span class="hint">#{{ row.id }}</span>
          <strong>{{ row.title }}</strong>
          <code dir="ltr" class="break-all">{{ row.formCode }}</code>
          <div class="ms-auto flex gap-2">
            <button data-action="edit" type="button" :disabled="busy || groupsPending" @click="editGroup(row.id)">ویرایش</button>
            <button data-action="delete" type="button" :disabled="busy || groupsPending" @click="deleteGroup(row.id)">حذف</button>
          </div>
        </li>
      </ul>
      <div v-if="groupPage > 1 || groupsMore" class="mt-3 flex items-center gap-2">
        <button type="button" :disabled="busy || groupsPending || groupPage === 1" @click="loadGroups(groupPage - 1)">قبلی</button>
        <span>صفحهٔ {{ groupPage }}</span>
        <button type="button" :disabled="busy || groupsPending || !groupsMore" @click="loadGroups(groupPage + 1)">بعدی</button>
      </div>
    </section>

    <dialog ref="dialog" aria-labelledby="record-picker-title" dir="rtl" @close="stopPicker">
      <header class="mb-3 flex items-center justify-between gap-2">
        <h2 id="record-picker-title" class="font-bold">فهرست فرم‌های سامانه</h2>
        <button type="button" @click="dialog.close()">بستن</button>
      </header>
      <div>
        <input ref="searchInput" v-model="term" type="search" maxlength="200" autofocus class="w-full"
          placeholder="جست‌وجوی عنوان یا کد فرم" aria-label="جست‌وجوی فهرست" @input="search" />
        <ul v-if="items.length" class="results mt-2 divide-y divide-slate-500/30">
          <li v-for="item in items" :key="item.code" class="py-1">
            <button type="button" class="result" :disabled="loading" @click="chooseForm(item)">
              <span>{{ item.title }}</span><code dir="ltr" class="hint break-all">{{ item.code }}</code>
            </button>
          </li>
        </ul>
        <p v-else-if="!loading && !pickerError" class="mt-2 hint">موردی پیدا نشد.</p>
        <div v-if="page > 1 || hasMore" class="mt-3 flex items-center gap-2">
          <button type="button" :disabled="loading || page === 1" @click="loadPicker(page - 1)">قبلی</button>
          <span>صفحهٔ {{ page }}</span>
          <button type="button" :disabled="loading || !hasMore" @click="loadPicker(page + 1)">بعدی</button>
        </div>
      </div>
      <p v-if="loading" role="status" class="mt-2 hint">در حال دریافت اطلاعات…</p>
      <p v-if="pickerError" role="alert" class="mt-2 error">{{ pickerError }}</p>
    </dialog>
  </section>
</template>

<style scoped>
.panel, dialog { border: 1px solid #64748b66; border-radius: .9rem; padding: 1rem; background: #171f30; color: #e2e8f0; }
dialog { margin: auto; width: min(42rem, calc(100vw - 2rem)); max-height: 90dvh; overflow: auto; }
dialog::backdrop { background: #070b14bc; }
button, input, textarea { border: 1px solid #64748b; border-radius: .5rem; padding: .45rem .7rem; background: #0f172a; color: #f1f5f9; }
textarea { resize: vertical; }
button:hover:not(:disabled) { background: #263a59; }
button:disabled { opacity: .5; cursor: not-allowed; }
.primary { background: #1e40af; }
.result { display: flex; width: 100%; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; text-align: start; border-color: transparent; }
.results { max-height: 45vh; overflow: auto; }
.hint { color: #b2c1d4; font-size: .85rem; }
.error { color: #fda4af; }
.required-mark { color: #fb7185; font-weight: 700; }
</style>
