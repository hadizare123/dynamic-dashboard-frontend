<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { apiFetch, sessionUser } from '../../../api/authApi'
import AccessDeleteDialog from '../../../components/AccessDeleteDialog.vue'
import ArchiveCategoryIcon, { categoryIconGroups, categoryIcons } from '../components/ArchiveCategoryIcon.vue'

const endpoint = '/api/documents/categories'
const level = key => sessionUser.value?.archiveCategoryAccess?.[key] ?? 0
const writable = key => level(key) === 2
const canCreate = computed(() => writable('create') && writable('title') && writable('code'))
const canUpdate = computed(() => writable('update') && ['title', 'code', 'icon'].some(writable))
const categories = ref([]), formOpen = ref(false), listOpen = ref(true), editing = ref(null)
const selectedId = ref(null)
const PAGE_SIZE = 10
const page = ref(1)
const pageCount = computed(() => Math.max(1, Math.ceil(categories.value.length / PAGE_SIZE)))
const pageStart = computed(() => (page.value - 1) * PAGE_SIZE)
const pageRows = computed(() => categories.value.slice(pageStart.value, pageStart.value + PAGE_SIZE))
const selectedRow = computed(() => pageRows.value.find(row => row.category_id === selectedId.value))
const formatNumber = new Intl.NumberFormat('fa-IR').format
const title = ref(''), code = ref(''), titleInput = ref(null), formPanel = ref(null)
const iconKey = ref(null), iconPickerOpen = ref(false), iconSearch = ref(''), iconSearchInput = ref(null), iconPickerButton = ref(null)
const selectedIcon = computed(() => categoryIcons.get(iconKey.value))
const normalizeSearch = value => value.toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/‌/g, ' ').replace(/\s+/g, ' ').trim()
const filteredIconGroups = computed(() => {
  const query = normalizeSearch(iconSearch.value)
  if (!query) return categoryIconGroups
  return categoryIconGroups.map(group => ({
    ...group,
    icons: group.icons.filter(icon => normalizeSearch(`${icon.name} ${group.label} ${icon.id}`).includes(query)),
  })).filter(group => group.icons.length)
})

async function toggleIconPicker() {
  iconPickerOpen.value = !iconPickerOpen.value
  if (!iconPickerOpen.value) return
  iconSearch.value = ''
  await nextTick()
  iconSearchInput.value?.focus()
}

function closeIconPicker() {
  if (!iconPickerOpen.value) return
  iconPickerOpen.value = false
  iconPickerButton.value?.focus()
}

function selectIcon(id) {
  iconKey.value = id
  closeIconPicker()
}
const loading = ref(false), saving = ref(false), deleting = ref(false)
const busy = computed(() => loading.value || saving.value || deleting.value)
const error = ref(''), message = ref(''), deleteError = ref('')
const pending = ref(null)

async function request(path = '', method = 'GET', body) {
  const response = await apiFetch(endpoint + path, {
    method,
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  }).catch(() => { throw new Error('ارتباط با سرور برقرار نشد.') })
  if (response.status === 204) return
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    const detail = data?.detail
    throw new Error(typeof detail === 'string' && /[\u0600-\u06ff]/u.test(detail)
      ? detail
      : response.status === 422 ? 'عنوان، کد یا آیکون انتخاب‌شده معتبر نیست.' : 'عملیات انجام نشد؛ دوباره تلاش کنید.')
  }
  return data
}

function setPage(value) {
  const nextPage = Math.min(pageCount.value, Math.max(1, value))
  if (nextPage !== page.value) {
    page.value = nextPage
    selectedId.value = null
  }
}

function syncPage() {
  setPage(page.value)
  if (!selectedRow.value) selectedId.value = null
}

async function load(reload = false) {
  if (busy.value || !level('list') || (reload && !writable('reload'))) return
  loading.value = true
  error.value = ''
  try {
    categories.value = await request(reload ? '?reload=true' : '')
    syncPage()
  } catch (e) {
    categories.value = []
    syncPage()
    error.value = e.message || 'خواندن دسته‌بندی‌ها ممکن نشد.'
  } finally { loading.value = false }
}

function resetForm() {
  editing.value = null
  title.value = code.value = ''
  iconKey.value = null
  iconPickerOpen.value = false
  formOpen.value = false
}

function selectRow(row) {
  if (!busy.value) selectedId.value = row.category_id
}

async function startEdit() {
  const row = selectedRow.value
  if (busy.value || !row || !canUpdate.value) return
  error.value = message.value = ''
  loading.value = true
  try {
    const item = await request(`/${row.category_id}`)
    editing.value = row.category_id
    title.value = item.title ?? ''
    code.value = item.code ?? ''
    iconKey.value = categoryIcons.has(item.icon_key) ? item.icon_key : null
    iconPickerOpen.value = false
    formOpen.value = true
  } catch (e) {
    error.value = e.message || 'خواندن اطلاعات فرم ممکن نشد.'
    return
  } finally { loading.value = false }
  await nextTick()
  formPanel.value?.scrollIntoView({ block: 'start', inline: 'nearest' })
  titleInput.value?.focus({ preventScroll: true })
}

async function save() {
  const id = editing.value
  if (busy.value || !(id === null ? canCreate.value : canUpdate.value)) return
  error.value = message.value = ''
  const payload = {}
  if (writable('title')) payload.title = title.value.trim()
  if (writable('code')) payload.code = code.value.trim()
  if (writable('icon')) payload.icon_key = iconKey.value
  if (payload.title === '' || payload.code === '') {
    error.value = 'عنوان و کد دسته‌بندی را وارد کنید.'
    return
  }
  saving.value = true
  try {
    const item = await request(id === null ? '' : `/${id}`, id === null ? 'POST' : 'PUT', payload)
    if (level('list') && item.category_id != null) {
      categories.value = id === null ? [item, ...categories.value]
        : categories.value.map(row => row.category_id === id ? item : row)
    }
    if (id === null) {
      setPage(1)
      syncPage()
    }
    message.value = id === null ? 'دسته‌بندی ثبت شد.' : 'تغییرات ذخیره شد.'
    resetForm()
  } catch (e) { error.value = e.message || 'ذخیره دسته‌بندی ممکن نشد.' }
  finally { saving.value = false }
}

function openDelete() {
  const row = selectedRow.value
  if (busy.value || !row || !writable('delete')) return
  pending.value = row
  deleteError.value = ''
}

function closeDelete() {
  if (deleting.value) return
  pending.value = null
  deleteError.value = ''
}

async function confirmDelete() {
  if (busy.value || !pending.value || !writable('delete')) return
  deleting.value = true
  deleteError.value = ''
  try {
    const id = pending.value.category_id
    await request(`/${id}`, 'DELETE')
    categories.value = categories.value.filter(row => row.category_id !== id)
    syncPage()
    if (editing.value === id) resetForm()
    error.value = ''
    message.value = 'دسته‌بندی حذف شد.'
    pending.value = null
  } catch (e) { deleteError.value = e.message || 'حذف دسته‌بندی ممکن نشد.' }
  finally { deleting.value = false }
}

onMounted(load)
</script>

<template>
  <main dir="rtl" class="min-h-screen bg-[#17151C] px-3 py-8 text-gray-100 sm:px-4">
    <div class="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 class="text-2xl font-black tracking-tight text-white">تعریف دسته‌بندی</h1>
        <p class="mt-2 text-sm text-gray-400">ثبت و مدیریت دسته‌بندی‌های بایگانی اسناد</p>
      </header>

      <p v-if="error" role="alert" class="rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200">{{ error }}</p>
      <p v-if="message" role="status" class="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">{{ message }}</p>

      <section v-if="level('create') || editing !== null" ref="formPanel" class="scroll-mt-4 rounded-2xl border border-white/15 bg-[#211e28]/95 shadow-2xl shadow-black/20">
        <button type="button" :aria-expanded="formOpen" aria-controls="category-form" :disabled="busy || (editing === null && !canCreate)" class="flex w-full items-center gap-3 px-5 py-4 text-right disabled:opacity-50 sm:px-8" @click="formOpen = !formOpen">
          <span aria-hidden="true" class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <svg viewBox="0 0 20 20" fill="none" class="h-5 w-5 transition-transform" :class="{ 'rotate-180': formOpen }"><path d="m5 7.5 5 5 5-5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </span>
          <span><span class="block text-lg font-bold text-white">{{ editing === null ? 'ثبت دسته‌بندی جدید' : 'ویرایش دسته‌بندی' }}</span><span class="block text-sm text-gray-400">{{ formOpen ? 'برای بستن کلیک کنید' : 'برای باز کردن کلیک کنید' }}</span></span>
        </button>
        <form v-show="formOpen" id="category-form" class="space-y-5 border-t border-white/10 px-5 pb-6 pt-5 sm:px-8" @submit.prevent="save">
          <fieldset :disabled="busy" class="grid gap-5 sm:grid-cols-2">
            <label v-if="level('title')" class="space-y-2 text-sm font-semibold"><span class="block">عنوان <span v-if="writable('title')" class="text-rose-400">*</span></span><input ref="titleInput" v-model.trim="title" class="form-control" dir="auto" :readonly="!writable('title')" :required="writable('title')" maxlength="150" placeholder="مثلاً: مدارک تحصیلی" /></label>
            <label v-if="level('code')" class="space-y-2 text-sm font-semibold"><span class="block">کد یکتا <span v-if="writable('code')" class="text-rose-400">*</span></span><input v-model.trim="code" class="form-control" dir="auto" :readonly="!writable('code')" :required="writable('code')" maxlength="50" placeholder="مثلاً: EDU" /><span class="block text-xs font-normal text-gray-400">بزرگ یا کوچک بودن حروف، کد را متمایز نمی‌کند.</span></label>
            <div v-if="level('icon')" class="space-y-2 sm:col-span-2" @keydown.esc.stop="closeIconPicker">
              <p id="category-icon-label" class="text-sm font-semibold">آیکون <span class="font-normal text-gray-400">(اختیاری)</span></p>
              <button ref="iconPickerButton" type="button" :disabled="!writable('icon')" aria-labelledby="category-icon-label category-icon-value" aria-controls="category-icon-picker" :aria-expanded="iconPickerOpen" class="flex w-full max-w-sm items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-start text-sm hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-300" @click="toggleIconPicker">
                <ArchiveCategoryIcon :name="iconKey" class="h-7 w-7 shrink-0 text-sky-300" />
                <span id="category-icon-value">{{ selectedIcon?.name || 'بدون آیکون؛ انتخاب آیکون' }}</span>
                <span aria-hidden="true" class="ms-auto text-gray-400">{{ iconPickerOpen ? '▴' : '▾' }}</span>
              </button>
              <div v-show="iconPickerOpen" id="category-icon-picker" class="space-y-3 rounded-xl border border-white/15 bg-black/10 p-3">
                <div class="flex flex-wrap items-center gap-2">
                  <input ref="iconSearchInput" v-model="iconSearch" type="search" aria-label="جست‌وجوی آیکون" class="form-control min-w-0 basis-52 grow" placeholder="جست‌وجو؛ مثلاً: بیمه، مرخصی یا مدرک…" @keydown.enter.prevent />
                  <button type="button" :aria-pressed="iconKey === null" class="rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10" @click="selectIcon(null)">بدون آیکون</button>
                </div>
                <div v-if="filteredIconGroups.length" class="max-h-72 space-y-4 overflow-y-auto p-1">
                  <section v-for="group in filteredIconGroups" :key="group.label" class="space-y-2">
                    <h3 class="text-xs font-bold text-gray-300">{{ group.label }}</h3>
                    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                      <button v-for="icon in group.icons" :key="icon.id" type="button" :aria-pressed="iconKey === icon.id" class="flex min-w-0 items-center gap-2 rounded-lg border px-2 py-2 text-start text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-300" :class="iconKey === icon.id ? 'border-sky-400 bg-sky-500/20' : 'border-white/10 hover:bg-white/10'" @click="selectIcon(icon.id)">
                        <ArchiveCategoryIcon :name="icon.id" class="h-8 w-8 shrink-0 text-sky-300" />
                        <span class="break-words">{{ icon.name }}</span>
                      </button>
                    </div>
                  </section>
                </div>
                <p v-else class="text-sm text-gray-400" role="status">آیکونی پیدا نشد.</p>
              </div>
            </div>
          </fieldset>
          <div class="flex gap-3">
            <button data-action="create" type="submit" :disabled="busy || !(editing === null ? canCreate : canUpdate)" class="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">{{ saving ? 'در حال ذخیره…' : editing === null ? 'ثبت دسته‌بندی' : 'ذخیرهٔ تغییرات' }}</button>
            <button type="button" :disabled="busy" class="rounded-xl border border-white/15 px-5 py-2 text-sm hover:bg-white/5 disabled:opacity-50" @click="resetForm">انصراف</button>
          </div>
        </form>
      </section>

      <section v-if="level('list')" class="rounded-2xl border border-white/15 bg-[#211e28]/95 shadow-2xl shadow-black/20" aria-labelledby="registered-categories">
        <h2 id="registered-categories">
          <button type="button" :aria-expanded="listOpen" aria-controls="category-list" class="flex w-full items-center gap-3 px-5 py-4 text-right sm:px-8" @click="listOpen = !listOpen">
            <span aria-hidden="true" class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <svg viewBox="0 0 20 20" fill="none" class="h-5 w-5 transition-transform" :class="{ 'rotate-180': listOpen }"><path d="m5 7.5 5 5 5-5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" /></svg>
            </span>
            <span><span class="block text-lg font-bold text-white">دسته‌بندی‌های ثبت‌شده</span><span class="block text-sm text-gray-400">{{ listOpen ? 'برای بستن کلیک کنید' : 'برای باز کردن کلیک کنید' }}</span></span>
          </button>
        </h2>
        <div v-show="listOpen" id="category-list" class="space-y-4 border-t border-white/10 px-5 pb-6 pt-5 sm:px-8">
          <div class="flex flex-wrap items-center gap-2">
            <button data-action="edit" v-if="level('update')" type="button" :disabled="busy || !selectedRow || !canUpdate" aria-controls="category-form" class="rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-sm text-sky-200 hover:bg-sky-500/20 disabled:opacity-50" @click="startEdit">ویرایش</button>
            <button data-action="delete" v-if="level('delete')" type="button" :disabled="busy || !selectedRow || !writable('delete')" class="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200 hover:bg-rose-500/20 disabled:opacity-50" @click="openDelete">حذف</button>
            <button v-if="level('reload')" type="button" :disabled="busy || !writable('reload')" class="ms-auto rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/5 disabled:opacity-50" @click="load(true)">بازخوانی</button>
          </div>
          <p v-if="categories.length" id="category-selection" class="break-words text-sm text-gray-300" aria-live="polite">
            <template v-if="selectedRow">ردیف انتخاب‌شده <bdi v-if="level('list.title')">{{ selectedRow.title }}</bdi> <bdi v-if="level('list.code')">{{ selectedRow.code }}</bdi></template>
            <template v-else>برای انتخاب، روی یک ردیف کلیک کنید.</template>
          </p>
          <p v-if="loading" role="status" class="text-sm text-gray-300">در حال بارگذاری…</p>
          <p v-else-if="!categories.length && !error" class="rounded-xl border border-white/10 p-4 text-sm text-gray-400">هنوز دسته‌بندی ثبت نشده است.</p>
          <div v-else-if="categories.length" class="overflow-x-auto rounded-xl border border-white/15">
            <table aria-labelledby="registered-categories" aria-describedby="category-selection" class="w-full min-w-[20rem] text-right text-sm">
              <thead class="border-b border-white/15 bg-white/10 text-gray-200">
                <tr>
                  <th scope="col" class="px-4 py-3">{{ level('list.title') ? 'عنوان' : 'ردیف' }}</th>
                  <th v-if="level('list.code')" scope="col" class="border-r border-white/10 px-4 py-3">کد یکتا</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-white/10">
                <tr v-for="(row, index) in pageRows" :key="row.category_id" class="align-middle"
                    :class="[selectedId === row.category_id ? 'bg-sky-500/20 text-white' : 'even:bg-white/5', { 'cursor-pointer hover:bg-sky-500/10': !busy && selectedId !== row.category_id }]"
                    @click="selectRow(row)">
                  <td class="max-w-xs break-words font-semibold">
                    <button type="button" :disabled="busy" :aria-pressed="selectedId === row.category_id"
                            :aria-label="level('list.title') ? `انتخاب ${row.title}` : `انتخاب ردیف ${formatNumber(pageStart + index + 1)}`" class="flex w-full cursor-inherit items-center gap-2 break-words px-4 py-3 text-right focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-300"
                            @click.stop="selectRow(row)">
                      <ArchiveCategoryIcon v-if="level('icon') && level('list.title') && categoryIcons.has(row.icon_key)" :name="row.icon_key" :title="categoryIcons.get(row.icon_key).name" class="h-7 w-7 shrink-0 text-sky-300" />
                      <bdi class="min-w-0">{{ level('list.title') ? row.title : formatNumber(pageStart + index + 1) }}</bdi>
                    </button>
                  </td>
                  <td v-if="level('list.code')" class="max-w-40 break-all border-r border-white/10 px-4 py-3 text-gray-300"><bdi>{{ row.code }}</bdi></td>
                </tr>
              </tbody>
            </table>
          </div>
          <nav v-if="!loading && categories.length" aria-label="صفحه‌بندی دسته‌بندی‌ها" class="flex flex-wrap items-center justify-between gap-3 text-sm">
            <p aria-live="polite" class="text-gray-300">
              نمایش {{ formatNumber(pageStart + 1) }} تا {{ formatNumber(pageStart + pageRows.length) }} از {{ formatNumber(categories.length) }} رکورد
            </p>
            <div class="flex items-center gap-2">
              <button type="button" :disabled="busy || page <= 1" class="rounded-lg border border-white/15 px-3 py-2 hover:bg-white/5 disabled:opacity-50" @click="setPage(page - 1)">قبلی</button>
              <span class="px-1 text-gray-300">صفحهٔ {{ formatNumber(page) }} از {{ formatNumber(pageCount) }}</span>
              <button type="button" :disabled="busy || page >= pageCount" class="rounded-lg border border-white/15 px-3 py-2 hover:bg-white/5 disabled:opacity-50" @click="setPage(page + 1)">بعدی</button>
            </div>
          </nav>
        </div>
      </section>
    </div>

    <AccessDeleteDialog v-if="pending" title="حذف دسته‌بندی"
      description="آیا از حذف این دسته‌بندی مطمئن هستید؟ حذف قابل بازگشت نیست."
      :item="level('list.title') ? pending.title : 'دسته‌بندی انتخاب‌شده'" confirm-label="حذف دسته‌بندی" busy-label="در حال حذف…"
      :busy="deleting" :error="deleteError" @cancel="closeDelete" @confirm="confirmDelete">
      <template v-if="level('list.code')" #detail><bdi dir="ltr">{{ pending.code }}</bdi></template>
    </AccessDeleteDialog>
  </main>
</template>

<style scoped>
.form-control { display: block; width: 100%; min-height: 48px; border: 1px solid rgba(209, 213, 219, .28); border-radius: .8rem; background: #302c38; padding: .8rem 1rem; color: #f9fafb; }
.form-control:focus-visible { outline: 2px solid #60a5fa; outline-offset: 1px; }
</style>
