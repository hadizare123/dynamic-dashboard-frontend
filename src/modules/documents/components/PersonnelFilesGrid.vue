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
  { key: 'archive_category_value', label: 'دسته‌بندی پایه', width: 180 },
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
    if (sortColumn.value === 'archive_category_value') return file.category?.archive_category_value_name || ''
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
  <div class="files-grid" role="region" aria-label="جدول اسناد" tabindex="0">
    <div class="grid-toolbar">
      <div class="grid-title"><span class="grid-dot" aria-hidden="true"></span><strong>فهرست اسناد</strong><span class="grid-subtitle">برای مشاهده سند، یک ردیف را انتخاب کنید</span></div>
    </div>
    <table>
      <colgroup><col class="row-number-column" /><col v-for="column in visibleColumns" :key="column.key" :style="{ width: widths[column.key] + 'px' }"></col></colgroup>
      <thead>
        <tr>
          <th class="row-number-heading" scope="col">ردیف</th>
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
        <tr v-for="(file, index) in sorted" :key="file.path" :tabindex="activePath === file.path ? 0 : -1"
          :class="{ 'can-open': canOpen, selected: activePath === file.path }" :aria-label="canOpen ? 'نمایش ' + (file.name || 'سند') : undefined"
          @focus="activePath = file.path" @click="activePath = file.path; openRow(file, $event)"
          @keydown="moveRow" @keydown.enter="openRow(file, $event)" @keydown.space="openRow(file, $event)">
          <td class="row-number"><span>{{ index + 1 }}</span></td>
          <td v-if="!visibleColumns.length">سند</td>
          <td v-if="columnLevels.personnel_number > 0"><bdi class="cell-text">{{ file.personnel_number ?? '—' }}</bdi></td>
          <td v-if="columnLevels.name > 0" :title="file.name"><span class="cell-text">{{ file.name }}</span></td>
          <td v-if="columnLevels.tag_code > 0" :title="file.tag_code"><bdi class="cell-text">{{ file.tag_code ?? '—' }}</bdi></td>
          <td v-if="columnLevels.archive_category_value > 0" :title="file.category?.archive_category_value_name || 'بدون دسته‌بندی پایه'"><span class="cell-text">{{ file.category?.archive_category_value_name || '—' }}</span></td>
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
  <p v-if="!sorted.length" class="empty-grid" role="status"><span class="empty-icon" aria-hidden="true">⌕</span><strong>سندی مطابق جستجو یافت نشد.</strong></p>
</template>

<style scoped>
.grid-search { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; padding: 10px; border: 1px solid var(--skin-line, #444454); border-radius: 12px; background: color-mix(in srgb, var(--skin-raised, #283343) 58%, var(--skin-panel, #211f2a)); box-shadow: inset 0 1px 0 rgba(255,255,255,.06), 0 5px 12px rgba(0,0,0,.12); font-size: 13px; }
.grid-search label { display: flex; align-items: center; gap: 7px; padding: 0 6px; color: var(--skin-text, #e4e8f2); white-space: nowrap; font-size: .85rem; }
.grid-search input { min-width: 0; flex: 1; padding: 10px 12px; border: 1px solid var(--skin-line, #6b7280); border-radius: 9px; background: var(--entry-background, var(--skin-field, #101825)); color: var(--skin-text, #f3f4f6); box-shadow: var(--entry-shadow, inset 3px 3px 7px rgba(0,0,0,.24)); }
.grid-search input:focus-visible { outline: none; border-color: var(--skin-accent, #93c5fd); box-shadow: var(--entry-focus-shadow, 0 0 0 3px color-mix(in srgb, var(--skin-accent, #93c5fd) 25%, transparent)); }
.empty-grid { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 18px; color: var(--skin-muted, #aab1bf); font-size: 13px; }
.empty-icon { color: var(--skin-accent, #93c5fd); font-size: 1.4rem; }
.files-grid { max-height: 442px; overflow-x: auto; overflow-y: auto; border: 1px solid var(--skin-line, #6b7280); border-radius: 12px; background: var(--skin-panel, #211f2a); box-shadow: 0 9px 20px rgba(0,0,0,.24), inset 0 1px 0 rgba(255,255,255,.08); }
.grid-toolbar { display: flex; align-items: center; padding: 13px 16px; border-bottom: 1px solid var(--skin-line, #4b4652); background: color-mix(in srgb, var(--skin-text, #e4e8f2) 5%, var(--skin-panel, #211f2a)); }
.grid-title { display: flex; align-items: center; gap: 9px; min-width: 0; }
.grid-title strong { font-size: .92rem; white-space: nowrap; }
.grid-subtitle { color: var(--skin-muted, #91a2bc); font-size: .76rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.grid-dot { width: 8px; height: 8px; flex: 0 0 auto; border-radius: 50%; background: var(--skin-accent, #93c5fd); box-shadow: 0 0 0 4px color-mix(in srgb, var(--skin-accent, #93c5fd) 18%, transparent), 0 0 12px color-mix(in srgb, var(--skin-accent, #93c5fd) 60%, transparent); }
table { width: max-content; min-width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; text-align: right; font-size: 13px; }
th { position: sticky; top: 0; z-index: 1; height: 44px; background: color-mix(in srgb, var(--skin-text, #e4e8f2) 14%, var(--skin-panel, #211f2a)); border-bottom: 1px solid var(--skin-line, #77717e); box-shadow: inset 0 1px 0 rgba(255,255,255,.14), inset 0 -3px 5px rgba(0,0,0,.15), 0 3px 6px rgba(0,0,0,.22); }
th, td { border-left: 1px solid var(--skin-line, #625c6a); }
th:last-child, td:last-child { border-left: 0; }
.row-number-column { width: 62px; }
.row-number-heading { width: 62px; color: var(--skin-muted, #91a2bc); text-align: center; font-size: .74rem; }
.sort-button { display: flex; align-items: center; justify-content: space-between; width: 100%; height: 44px; padding: 0 12px; color: inherit; background: transparent; border: 0; font: inherit; font-weight: 700; text-align: right; cursor: pointer; }
.sort-button:hover { background: color-mix(in srgb, var(--skin-accent, #93c5fd) 12%, transparent); }
.column-resizer { position: absolute; top: 0; bottom: 0; left: -4px; z-index: 2; width: 9px; cursor: col-resize; touch-action: none; }
.column-resizer:focus-visible, .sort-button:focus-visible { outline: 2px solid var(--skin-accent, #93c5fd); outline-offset: -2px; }
td { height: 40px; padding: 0 12px; border-bottom: 1px solid var(--skin-line, #4b4652); box-shadow: inset 0 1px 0 rgba(255,255,255,.06), inset 0 -3px 5px rgba(0,0,0,.1); }
.row-number { width: 62px; padding: 0; color: var(--skin-muted, #91a2bc); text-align: center; }
.row-number span { display: inline-grid; place-items: center; width: 27px; height: 25px; border: 1px solid color-mix(in srgb, var(--skin-line, #4b4652) 80%, transparent); border-radius: 7px; background: color-mix(in srgb, var(--skin-text, #e4e8f2) 5%, transparent); }
tr:last-child td { border-bottom: 0; }
tbody tr { height: 40px; }
tbody tr.can-open { cursor: pointer; }
tbody tr:nth-child(odd) { background: color-mix(in srgb, var(--skin-text, #e4e8f2) 4%, var(--skin-panel, #211f2a)); }
tbody tr:nth-child(even) { background: color-mix(in srgb, var(--skin-text, #e4e8f2) 9%, var(--skin-panel, #211f2a)); }
tbody tr:hover, tbody tr:focus-visible { background: color-mix(in srgb, var(--skin-accent, #93c5fd) 20%, var(--skin-panel, #211f2a)); outline: 2px solid var(--skin-accent, #93c5fd); outline-offset: -2px; }
tbody tr.selected { background: color-mix(in srgb, var(--skin-accent, #93c5fd) 32%, var(--skin-panel, #211f2a)); }
.selected td { box-shadow: inset 0 1px 0 rgba(255,255,255,.18), inset 0 -3px 6px rgba(0,0,0,.2); }
.cell-text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.category { display: flex; align-items: center; gap: 8px; min-width: 0; }
@media (max-width: 700px) { .grid-search { align-items: stretch; flex-direction: column; } .grid-search label { justify-content: flex-start; } .grid-subtitle { display: none; } }
</style>
