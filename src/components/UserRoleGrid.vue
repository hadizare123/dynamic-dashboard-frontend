<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch, onMounted } from 'vue'
import { adminRequest } from '../api/accessAdminApi'
import AccessDeleteDialog from './AccessDeleteDialog.vue'

const props = defineProps({ user: { type: Object, default: null } })
const emit = defineEmits(['busy-change'])

const userId = computed(() => props.user?.userId ?? null)
const roleId = ref(null), editingRoleId = ref(null), roleSearch = ref(''), roleSearchInput = ref(null)
const pickerOpen = ref(false), picker = ref(null), pickerButton = ref(null), gridScroll = ref(null)
let loadVersion = 0
const columnWidths = ref(null)
const defaultColumnWidths = ['auto', '26%', '150px']
const resizeLabels = ['تغییر عرض ستون‌های عنوان نقش و کد نقش', 'تغییر عرض ستون‌های کد نقش و عملیات']
const minimumWidths = [88, 72, 142]
let columnDrag = null

function resizeLimits(index, tableWidth, sizes) {
  const minimum = minimumWidths[index] / tableWidth * 100
  const maximum = sizes[index] + sizes[index + 1] - minimumWidths[index + 1] / tableWidth * 100
  return [minimum, Math.max(minimum, maximum)]
}

function resizeColumns(index, delta, tableWidth, sizes) {
  if (!tableWidth) return
  const [minimum, maximum] = resizeLimits(index, tableWidth, sizes)
  const first = Math.min(maximum, Math.max(minimum, sizes[index] + delta / tableWidth * 100))
  const updated = [...sizes]
  updated[index] = first
  updated[index + 1] = sizes[index] + sizes[index + 1] - first
  columnWidths.value = updated
}

function readColumns(handle) {
  const table = handle.closest('table')
  const width = table.getBoundingClientRect().width
  return { width, sizes: [...table.tHead.rows[0].cells].map(cell => cell.getBoundingClientRect().width / width * 100) }
}

function startColumnResize(event, index) {
  if (!event.isPrimary || event.button !== 0) return
  const handle = event.currentTarget
  const direction = getComputedStyle(handle).direction === 'rtl' ? -1 : 1
  handle.setPointerCapture(event.pointerId)
  columnDrag = { index, ...readColumns(handle), direction, start: event.clientX, id: event.pointerId }
}

function moveColumnResize(event) {
  if (columnDrag?.id !== event.pointerId) return
  const { index, width, direction, start, sizes } = columnDrag
  resizeColumns(index, (event.clientX - start) * direction, width, sizes)
}

function endColumnResize(event) {
  if (columnDrag?.id === event.pointerId) columnDrag = null
}

function resizeWithKeys(event, index) {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
  event.preventDefault()
  const handle = event.currentTarget
  const direction = getComputedStyle(handle).direction === 'rtl' ? -1 : 1
  const step = event.shiftKey ? 24 : 8
  const { width, sizes } = readColumns(handle)
  resizeColumns(index, (event.key === 'ArrowLeft' ? -step : step) * direction, width, sizes)
}
const roles = ref([]), rows = ref([]), loaded = ref(false), loading = ref(false), saving = ref(false)
const gridSearch = ref(''), sortColumn = ref(''), sortDirection = ref(1)
const gridColumns = [{ key: 'roleTitle', label: 'عنوان نقش' }, { key: 'roleCode', label: 'کد نقش' }, { key: '', label: 'عملیات' }]
const collator = new Intl.Collator('fa', { numeric: true, sensitivity: 'base' })
const visibleRows = computed(() => {
  const query = normalizeRoleSearch(gridSearch.value)
  const filtered = rows.value.filter(row => [row.roleTitle, row.roleCode]
    .some(value => normalizeRoleSearch(value).includes(query)))
  const key = sortColumn.value
  return key ? filtered.sort((a, b) => sortDirection.value * collator.compare(a[key], b[key])) : filtered
})
function sortBy(key) {
  sortDirection.value = sortColumn.value === key ? -sortDirection.value : 1
  sortColumn.value = key
}
const rolePage = ref(1), pageSize = 5
const rolePageCount = computed(() => Math.max(1, Math.ceil(visibleRows.value.length / pageSize)))
const pageRows = computed(() => visibleRows.value.slice((rolePage.value - 1) * pageSize, rolePage.value * pageSize))
watch(rolePageCount, count => { rolePage.value = Math.min(rolePage.value, count) })
watch([gridSearch, sortColumn, sortDirection], () => {
  rolePage.value = 1
  if (gridScroll.value) gridScroll.value.scrollTop = 0
})
watch(rolePage, () => { if (gridScroll.value) gridScroll.value.scrollTop = 0 })
const pendingDelete = ref(null), deleting = ref(false), deleteError = ref('')
const error = ref(''), message = ref('')
const locked = computed(() => loading.value || saving.value || !!pendingDelete.value)
watch(() => saving.value || deleting.value, busy => emit('busy-change', busy), { flush: 'sync' })
const availableRoles = computed(() => {
  const assignedIds = new Set(rows.value.map(row => row.roleId))
  return roles.value.filter(role => !assignedIds.has(role.roleId))
})

function normalizeRoleSearch(value) {
  return value.normalize('NFKC').toLowerCase()
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ').trim()
}

const filteredRoles = computed(() => {
  const query = normalizeRoleSearch(roleSearch.value)
  return availableRoles.value.filter(role =>
    normalizeRoleSearch(role.title).includes(query) || normalizeRoleSearch(role.code).includes(query))
})
const selectedRole = computed(() => availableRoles.value.find(role => role.roleId === roleId.value))

async function openPicker() {
  if (locked.value || !availableRoles.value.length) return
  pickerOpen.value = true
  await nextTick()
  roleSearchInput.value?.focus({ preventScroll: true })
}

function closePicker(restoreFocus = false) {
  if (!pickerOpen.value) return
  pickerOpen.value = false
  roleSearch.value = ''
  if (restoreFocus) pickerButton.value?.focus({ preventScroll: true })
}

function closeOutside(event) {
  if (!picker.value?.contains(event.target)) closePicker()
}

function closeOnFocusOut(event) {
  if (event.relatedTarget && !picker.value?.contains(event.relatedTarget)) closePicker()
}

function moveOption(event, offset) {
  const options = [...(picker.value?.querySelectorAll('.role-option') ?? [])]
  if (!options.length) return
  const current = options.indexOf(event.target)
  const next = current < 0 ? (offset > 0 ? 0 : options.length - 1) : (current + offset + options.length) % options.length
  const option = options[next]
  option.focus({ preventScroll: true })
  const list = option.closest('.role-options')
  if (!list) return
  const bounds = list.getBoundingClientRect()
  const item = option.getBoundingClientRect()
  if (item.top < bounds.top) list.scrollTop += item.top - bounds.top
  else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom
}

function chooseRole(role) {
  if (locked.value) return
  roleId.value = role.roleId
  closePicker(true)
}

function resetEditor() {
  closePicker()
  roleId.value = editingRoleId.value = null
}

async function load(force = false) {
  if (!force && locked.value) return
  const id = userId.value
  const version = ++loadVersion
  resetEditor()
  loaded.value = false
  rows.value = []
  error.value = message.value = ''
  loading.value = id !== null
  if (gridScroll.value) gridScroll.value.scrollTop = 0
  if (id === null) return

  try {
    const [catalog, detail] = await Promise.all([
      adminRequest('/roles'), adminRequest(`/user-roles?userId=${id}`),
    ])
    if (version !== loadVersion) return
    roles.value = catalog
    rows.value = detail
    loaded.value = true
  } catch (e) {
    if (version === loadVersion) error.value = e.message
  } finally {
    if (version === loadVersion) loading.value = false
  }
}

async function edit(row) {
  if (!loaded.value || locked.value || !availableRoles.value.length) return
  resetEditor()
  error.value = message.value = ''
  editingRoleId.value = row.roleId
  await openPicker()
}

async function save() {
  if (!loaded.value || locked.value || !selectedRole.value) return
  closePicker()
  const oldId = editingRoleId.value
  saving.value = true
  error.value = message.value = ''
  try {
    const saved = oldId === null
      ? await adminRequest('/user-roles', 'POST', { userId: userId.value, roleId: roleId.value })
      : await adminRequest(`/user-roles/${userId.value}/${oldId}`, 'PUT', { roleId: roleId.value })
    rows.value = [...rows.value.filter(row => row.roleId !== oldId), saved]
      .sort((a, b) => a.roleTitle.localeCompare(b.roleTitle, 'fa') || a.roleId - b.roleId)
    resetEditor()
    message.value = oldId === null ? 'نقش به کاربر تخصیص داده شد.' : 'نقش تخصیص‌یافته تغییر کرد.'
  } catch (e) {
    error.value = e.message
  } finally {
    saving.value = false
  }
}

function openDelete(row) {
  if (locked.value) return
  deleteError.value = ''
  pendingDelete.value = row
}

async function confirmDelete() {
  const row = pendingDelete.value
  if (!row || deleting.value) return
  deleting.value = true
  deleteError.value = error.value = message.value = ''
  try {
    await adminRequest(`/user-roles/${row.userId}/${row.roleId}`, 'DELETE')
    rows.value = rows.value.filter(item => item.roleId !== row.roleId)
    if (editingRoleId.value === row.roleId) resetEditor()
    pendingDelete.value = null
    message.value = 'تخصیص نقش حذف شد.'
  } catch (e) {
    deleteError.value = e.message
  } finally {
    deleting.value = false
  }
}

onMounted(() => document.addEventListener('pointerdown', closeOutside))
onBeforeUnmount(() => {
  loadVersion++
  document.removeEventListener('pointerdown', closeOutside)
})
watch(userId, () => {
  rolePage.value = 1
  load(true)
}, { immediate: true })
</script>

<template>
  <section id="user-role-detail" class="skin-panel user-role-detail" aria-labelledby="user-role-detail-title">
    <div class="list-header">
      <h2 id="user-role-detail-title" :title="user?.username">نقش‌های کاربر<template v-if="user">: <bdi>{{ user.username }}</bdi></template></h2>
      <button v-if="user" type="button" :disabled="locked" @click="load()">بازخوانی نقش‌ها</button>
    </div>
    <p v-if="!user">برای دیدن نقش‌ها، روی یکی از کاربران در لیست بالا کلیک کنید.</p>

    <template v-if="user">
      <form class="role-editor" @submit.prevent="save">
        <div ref="picker" class="role-picker" @focusout="closeOnFocusOut" @keydown.esc.stop.prevent="closePicker(true)">
          <span id="user-role-detail-role-label">{{ editingRoleId === null ? 'نقش برای تخصیص' : 'نقش جایگزین' }}</span>
          <button id="user-role-detail-role" ref="pickerButton" type="button" class="role-picker-trigger"
            aria-labelledby="user-role-detail-role-label user-role-detail-role-value"
            :aria-expanded="pickerOpen" :aria-controls="pickerOpen ? 'user-role-detail-options' : undefined" :disabled="locked || !loaded || !availableRoles.length"
            @click="pickerOpen ? closePicker() : openPicker()" @keydown.down.prevent="openPicker">
            <span id="user-role-detail-role-value" dir="auto">{{ selectedRole ? `${selectedRole.title} — ${selectedRole.code}` : loaded && !availableRoles.length ? 'نقش قابل تخصیصی نیست' : 'انتخاب نقش' }}</span>
            <span aria-hidden="true">▾</span>
          </button>
          <div v-if="pickerOpen" id="user-role-detail-options" class="role-picker-popup" role="group" aria-label="گزینه‌های نقش"
            @keydown.down.prevent="moveOption($event, 1)" @keydown.up.prevent="moveOption($event, -1)">
            <input ref="roleSearchInput" v-model="roleSearch" type="search" aria-label="جست‌وجو در نقش‌ها"
              placeholder="جست‌وجوی عنوان یا کد نقش" autocomplete="off" dir="auto" @keydown.enter.prevent />
            <ul v-if="filteredRoles.length" class="role-options">
              <li v-for="role in filteredRoles" :key="role.roleId">
                <button type="button" class="role-option" :aria-pressed="roleId === role.roleId" @click="chooseRole(role)">
                  <bdi>{{ role.title }}</bdi> <bdi dir="ltr">{{ role.code }}</bdi>
                </button>
              </li>
            </ul>
            <p v-else class="hint" role="status">نقشی با این عنوان یا کد پیدا نشد.</p>
          </div>
        </div>
        <div class="actions">
          <button data-action="create" type="submit" class="primary" :disabled="locked || !selectedRole">
            {{ saving ? 'در حال ذخیره…' : editingRoleId === null ? 'تخصیص نقش' : 'ذخیره تغییر نقش' }}
          </button>
          <button v-if="editingRoleId !== null || selectedRole" type="button" :disabled="locked" @click="resetEditor">انصراف</button>
        </div>
      </form>
      <div class="role-grid-block">
        <div class="grid-search">
          <label for="assigned-role-search">جستجو در گرید</label>
          <input id="assigned-role-search" v-model="gridSearch" type="search" placeholder="جستجو در همهٔ ستون‌ها…" />
        </div>
        <div ref="gridScroll" class="grid-scroll" role="region" aria-label="گرید نقش‌های کاربر" :aria-busy="loading" tabindex="0">
        <table class="roles-table">
          <colgroup><col v-for="(width, index) in defaultColumnWidths" :key="index" :style="{ width: columnWidths ? `${columnWidths[index]}%` : width }" /></colgroup>
          <thead><tr>
            <th v-for="(column, index) in gridColumns" :key="column.label" scope="col"
              :aria-sort="column.key && sortColumn === column.key ? (sortDirection === 1 ? 'ascending' : 'descending') : undefined">
              <button v-if="column.key" type="button" class="sort-button" @click="sortBy(column.key)">
                {{ column.label }} <span aria-hidden="true">{{ sortColumn === column.key ? (sortDirection === 1 ? '▲' : '▼') : '↕' }}</span>
              </button>
              <span v-else class="column-label">{{ column.label }}</span>
              <span v-if="index < 2" class="column-resize" role="separator" tabindex="0" aria-orientation="vertical" :aria-label="resizeLabels[index]"
                :title="`${resizeLabels[index]}؛ بکشید یا از کلیدهای جهت‌دار استفاده کنید`"
                @pointerdown.prevent="startColumnResize($event, index)" @pointermove="moveColumnResize"
                @pointerup="endColumnResize" @pointercancel="endColumnResize" @lostpointercapture="endColumnResize"
                @keydown="resizeWithKeys($event, index)" />
            </th>
          </tr></thead>
          <tbody>
            <tr v-if="loading"><td colspan="3"><span role="status">در حال بارگذاری نقش‌ها…</span></td></tr>
            <tr v-else-if="!loaded"><td colspan="3">نقش‌های کاربر بارگیری نشدند.</td></tr>
            <tr v-else-if="!roles.length"><td colspan="3">ابتدا در <RouterLink :to="{ name: 'portal-roles' }" class="underline">تعریف نقش</RouterLink> یک نقش ثبت کنید.</td></tr>
            <tr v-else-if="!rows.length"><td colspan="3">هنوز نقشی به این کاربر تخصیص داده نشده است.</td></tr>
            <tr v-else-if="!visibleRows.length"><td colspan="3"><span role="status">نقشی مطابق جستجو پیدا نشد.</span></td></tr>
            <tr v-for="row in pageRows" :key="row.roleId" :class="{ 'editing-row': editingRoleId === row.roleId }">
              <td><bdi class="role-cell-text" :title="row.roleTitle">{{ row.roleTitle }}</bdi></td>
              <td><bdi class="role-cell-text" dir="ltr" :title="row.roleCode">{{ row.roleCode }}</bdi></td>
              <td><div class="actions role-row-actions">
                <button data-action="edit" type="button" :disabled="locked || !availableRoles.length" :aria-label="`ویرایش تخصیص ${row.roleTitle}`" @click="edit(row)">ویرایش</button>
                <button data-action="delete" type="button" class="danger" :disabled="locked" :aria-label="`حذف تخصیص ${row.roleTitle}`" @click="openDelete(row)">حذف</button>
              </div></td>
            </tr>
          </tbody>
        </table>
        </div>
        <nav v-if="rolePageCount > 1" class="role-pagination" aria-label="صفحه‌بندی نقش‌ها">
          <button type="button" :disabled="rolePage <= 1" @click="rolePage--">قبلی</button>
          <span aria-live="polite">صفحه {{ rolePage.toLocaleString('fa-IR') }} از {{ rolePageCount.toLocaleString('fa-IR') }}</span>
          <button type="button" :disabled="rolePage >= rolePageCount" @click="rolePage++">بعدی</button>
        </nav>
      </div>
    </template>
    <div v-if="error || message" class="role-status">
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-if="message" class="success" role="status">{{ message }}</p>
    </div>

    <AccessDeleteDialog v-if="pendingDelete" title="حذف تخصیص نقش"
      description="فقط ارتباط این نقش با کاربر حذف می‌شود؛ حساب کاربر و خودِ نقش باقی می‌مانند."
      :item="pendingDelete.roleTitle" confirm-label="حذف تخصیص" busy-label="در حال حذف…"
      :busy="deleting" :error="deleteError" @cancel="pendingDelete = null" @confirm="confirmDelete">
      <template #detail>کاربر: <bdi>{{ pendingDelete.username }}</bdi></template>
    </AccessDeleteDialog>
  </section>
</template>

<style scoped>
.user-role-detail { grid-column: 1 / -1; min-width: 0; display: grid; gap: 16px; }
.user-role-detail h2 { min-inline-size: 0; margin-bottom: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.user-role-detail .list-header { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px; }
.user-role-detail .list-header button { white-space: nowrap; }
.role-status p { margin: 0; }
.role-picker { position: relative; display: grid; gap: 10px; flex: 1 1 240px; min-width: 0; max-width: 360px; }
.role-picker .role-picker-trigger { display: flex; justify-content: space-between; gap: 10px; min-height: 46px; text-align: start; background: var(--access-raised); }
.role-picker-trigger span:first-child { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.role-option bdi { overflow-wrap: anywhere; }
.role-picker-popup { position: absolute; inset-inline: 0; top: calc(100% + 6px); z-index: 10; display: grid; gap: 8px; padding: 8px; border: 1px solid var(--access-line); border-radius: 10px; background: var(--access-panel); box-shadow: 0 10px 25px #0005; }
.role-options { max-height: min(14rem, 32vh); overflow: auto; overscroll-behavior: contain; list-style: none; margin: 0; padding: 3px; }
.role-picker .role-option { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px; width: 100%; border-color: transparent; text-align: start; }
.role-option[aria-pressed='true'] { background: var(--access-selection); }
.role-grid-block { min-inline-size: 0; }
.grid-search { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; font-size: 13px; }
.user-role-detail .grid-search label { display: block; flex-shrink: 0; }
.user-role-detail .grid-search input { width: auto; min-width: 0; min-height: 0; flex: 1; padding: 8px 10px; border-radius: 5px; }
.grid-scroll { max-block-size: min(242px, 36vh); overflow: auto; overscroll-behavior: contain; border: 1px solid var(--access-line); border-radius: 4px; }
.role-pagination { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 8px; font-size: 13px; }
.roles-table { inline-size: 100%; min-inline-size: 26rem; table-layout: fixed; border-collapse: separate; border-spacing: 0; text-align: right; font-size: 13px; }
.roles-table th { position: sticky; top: 0; z-index: 1; height: 40px; background: var(--access-raised); border-bottom: 1px solid var(--access-line); }
.roles-table th, .roles-table td { border-inline-end: 1px solid var(--access-line); vertical-align: middle; }
.roles-table th:last-child, .roles-table td:last-child { border-inline-end: 0; }
.roles-table th { padding: 0; }
.roles-table .sort-button { display: flex; align-items: center; justify-content: space-between; width: 100%; height: 40px; padding: 0 12px; border: 0; border-radius: 0; background: transparent; text-align: right; white-space: nowrap; }
.column-label { display: block; padding: 0 12px; }
.roles-table td { height: 40px; padding: 0 12px; border-bottom: 1px solid var(--access-line); }
.roles-table tbody tr:last-child td { border-bottom-color: transparent; }
.roles-table tbody tr:hover, .roles-table tbody tr:focus-within, .roles-table tbody tr.editing-row { background: var(--access-selection); }
.role-cell-text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: right; }
.roles-table .role-row-actions { flex-wrap: nowrap; justify-content: center; gap: 6px; }
.roles-table .role-row-actions button { min-height: 0; padding: 3px 8px; white-space: nowrap; }
.roles-table .column-resize { position: absolute; z-index: 2; inset-block: 0; inset-inline-end: -4px; inline-size: 9px; cursor: col-resize; touch-action: none; user-select: none; }
.column-resize:hover, .column-resize:active { background: var(--access-selection); }
.column-resize:focus-visible { outline: 2px solid var(--access-accent); outline-offset: -2px; }
.role-editor { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; }
</style>
