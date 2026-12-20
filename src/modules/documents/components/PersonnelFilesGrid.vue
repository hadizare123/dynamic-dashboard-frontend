<script setup>
import { computed, ref, watch, watchEffect } from 'vue'
import ArchiveCategoryIcon from './ArchiveCategoryIcon.vue'

const props = defineProps({ files: { type: Array, default: () => [] }, search: { type: String, default: '' }, searchLevel: { type: Number, default: 0 }, columnLevels: { type: Object, default: () => ({}) }, canOpen: Boolean })
const emit = defineEmits(['open', 'order', 'update:search'])
const sortColumn = ref('')
const sortDirection = ref(1)
const columns = [
  { key: 'personnel_number', label: 'شماره', width: 120 },
  { key: 'name', label: 'عنوان', width: 220 },
  { key: 'tag_code', label: 'کد دسته‌بندی', width: 135 },
  { key: 'category', label: 'دسته‌بندی', width: 180 },
  { key: 'inserted_at', label: 'تاریخ و زمان درج', width: 200 },
  { key: 'user_id', label: 'کد کاربر', width: 120 },
]
const visibleColumns = computed(() => columns.filter(({ key }) => props.columnLevels[key] > 0))
const widths = ref(Object.fromEntries(columns.map(column => [column.key, column.width])))
const activePath = ref('')
const collator = new Intl.Collator('fa', { numeric: true, sensitivity: 'base' })
const sorted = computed(() => {
  if (!visibleColumns.value.some(column => column.key === sortColumn.value)) return props.files
  const value = file => {
    if (sortColumn.value === 'category') return file.category?.title || ''
    if (sortColumn.value === 'inserted_at') return file.inserted_at ? Date.parse(file.inserted_at) : ''
    return file[sortColumn.value] ?? ''
  }
  return [...props.files].sort((first, second) => sortDirection.value * collator.compare(value(first), value(second)))
})
watchEffect(() => emit('order', sorted.value))
watch(sorted, rows => {
  if (!rows.some(file => file.path === activePath.value)) activePath.value = rows[0]?.path ?? ''
}, { immediate: true })

function moveRow(event) {
  const rows = Array.from(event.currentTarget.parentElement.querySelectorAll('tr'))
  const current = rows.indexOf(event.currentTarget)
  let next = current
  if (event.key === 'ArrowDown') next = Math.min(rows.length - 1, current + 1)
  else if (event.key === 'ArrowUp') next = Math.max(0, current - 1)
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = rows.length - 1
  else if (event.key === 'PageDown') next = Math.min(rows.length - 1, current + 10)
  else if (event.key === 'PageUp') next = Math.max(0, current - 10)
  else return
  event.preventDefault()
  rows[next]?.focus()
}

function openRow(file, event) {
  if (!props.canOpen) return
  event.preventDefault()
  emit('open', file)
}

function sortBy(column) {
  sortDirection.value = sortColumn.value === column ? -sortDirection.value : 1
  sortColumn.value = column
}
function resizeStart(event, column) {
  if (event.button !== 0) return
  event.currentTarget.setPointerCapture(event.pointerId)
  event.currentTarget.dataset.startX = event.clientX
  event.currentTarget.dataset.startWidth = widths.value[column]
}
function resizeMove(event, column) {
  if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
  const initial = Number(event.currentTarget.dataset.startWidth)
  const distance = Number(event.currentTarget.dataset.startX) - event.clientX
  widths.value[column] = Math.max(120, Math.min(1000, initial + distance))
}
function resizeKey(event, column) {
  const distance = event.key === 'ArrowLeft' ? 10 : event.key === 'ArrowRight' ? -10 : 0
  if (!distance) return
  event.preventDefault()
  widths.value[column] = Math.max(120, Math.min(1000, widths.value[column] + distance))
}
</script>

<template>
  <div v-if="searchLevel > 0" class="grid-search">
    <label for="personnel-grid-search">جستجو در گرید</label>
    <input id="personnel-grid-search" type="search" :value="search" :readonly="searchLevel !== 2" placeholder="جستجو در همهٔ ستون‌ها…"
      @input="searchLevel === 2 && emit('update:search', $event.target.value)">
  </div>
  <div class="files-grid" role="region" aria-label="جدول پرونده‌ها" tabindex="0">
    <table>
      <colgroup><col v-for="column in visibleColumns" :key="column.key" :style="{ width: widths[column.key] + 'px' }"></colgroup>
      <thead>
        <tr>
          <th v-if="!visibleColumns.length" scope="col">سند</th>
          <th v-for="column in visibleColumns"
            :key="column.key" scope="col" :aria-sort="sortColumn === column.key ? (sortDirection === 1 ? 'ascending' : 'descending') : 'none'">
            <button type="button" class="sort-button" @click="sortBy(column.key)">
              {{ column.label }} <span aria-hidden="true">{{ sortColumn === column.key ? (sortDirection === 1 ? '▲' : '▼') : '↕' }}</span>
            </button>
            <span class="column-resizer" role="separator" tabindex="0" aria-orientation="vertical"
              :aria-label="'تغییر عرض ستون ' + column.label" @pointerdown.prevent="resizeStart($event, column.key)"
              @pointermove="resizeMove($event, column.key)" @keydown="resizeKey($event, column.key)" />
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="file in sorted" :key="file.path" :tabindex="activePath === file.path ? 0 : -1"
          :class="{ 'can-open': canOpen }" :aria-label="canOpen ? 'نمایش ' + (file.name || 'سند') : undefined"
          @focus="activePath = file.path" @click="activePath = file.path; openRow(file, $event)"
          @keydown="moveRow" @keydown.enter="openRow(file, $event)" @keydown.space="openRow(file, $event)">
          <td v-if="!visibleColumns.length">سند</td>
          <td v-if="columnLevels.personnel_number > 0"><bdi class="cell-text">{{ file.personnel_number ?? '—' }}</bdi></td>
          <td v-if="columnLevels.name > 0" :title="file.name"><span class="cell-text">{{ file.name }}</span></td>
          <td v-if="columnLevels.tag_code > 0" :title="file.tag_code"><bdi class="cell-text">{{ file.tag_code ?? '—' }}</bdi></td>
          <td v-if="columnLevels.category > 0" :title="file.category?.title || 'بدون دسته‌بندی'">
            <span v-if="file.category" class="category">
              <ArchiveCategoryIcon :name="file.category.icon_key" class="h-5 w-5 shrink-0" />
              <bdi class="cell-text">{{ file.category.title }}</bdi>
            </span>
            <span v-else>—</span>
          </td>
          <td v-if="columnLevels.inserted_at > 0" :title="file.insertedLabel"><bdi dir="ltr" class="cell-text">{{ file.insertedLabel || '—' }}</bdi></td>
          <td v-if="columnLevels.user_id > 0"><bdi class="cell-text">{{ file.user_id ?? '—' }}</bdi></td>
        </tr>
      </tbody>
    </table>
  </div>
  <p v-if="!sorted.length" class="empty-grid" role="status">سندی مطابق جستجو یافت نشد.</p>
</template>

<style scoped>
.grid-search { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; font-size: 13px; }
.grid-search input { min-width: 0; flex: 1; padding: 8px 10px; border: 1px solid #6b7280; border-radius: 5px; background: #252131; color: #f3f4f6; }
.grid-search input:focus-visible { outline: 2px solid #93c5fd; }
.empty-grid { padding: 18px; text-align: center; color: #aab1bf; font-size: 13px; }
.files-grid { max-height: 442px; overflow: auto; border: 1px solid #6b7280; border-radius: 4px; }
table { width: max-content; min-width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; text-align: right; font-size: 13px; }
th { position: sticky; top: 0; z-index: 1; height: 40px; background: #393440; border-bottom: 1px solid #77717e; }
th, td { border-left: 1px solid #625c6a; }
th:last-child, td:last-child { border-left: 0; }
.sort-button { display: flex; align-items: center; justify-content: space-between; width: 100%; height: 40px; padding: 0 12px; text-align: right; }
.column-resizer { position: absolute; top: 0; bottom: 0; left: -4px; z-index: 2; width: 9px; cursor: col-resize; touch-action: none; }
.column-resizer:focus-visible { outline: 2px solid #93c5fd; }
td { height: 40px; padding: 0 12px; border-bottom: 1px solid #4b4652; }
tr:last-child td { border-bottom: 0; }
tbody tr { height: 40px; }
tbody tr.can-open { cursor: pointer; }
tbody tr:hover, tbody tr:focus-visible { background: #514b60; outline: 2px solid #93c5fd; outline-offset: -2px; }
.cell-text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.category { display: flex; align-items: center; gap: 8px; min-width: 0; }
</style>
