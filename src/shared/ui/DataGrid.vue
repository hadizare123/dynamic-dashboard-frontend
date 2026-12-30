<script setup>
import { ref } from 'vue'

const props = defineProps({
  rows: { type: Array, default: () => [] }, selectedId: Number, sortBy: String, sortDir: String, loading: Boolean,
  fit: Boolean,
  page: { type: Number, default: 1 }, pageSize: { type: Number, default: 10 },
  rowKey: { type: String, default: 'id' }, title: { type: String, default: 'فهرست پرسنل' },
  subtitle: { type: String, default: 'برای نمایش جزئیات، یک ردیف را انتخاب کنید' },
  ariaLabel: { type: String, default: 'اطلاعات پرسنلی' }, emptyText: { type: String, default: 'پرسنلی یافت نشد.' },
  emptyHint: { type: String, default: 'عبارت دیگری را جستجو کنید یا فهرست را بازخوانی کنید.' },
  columns: { type: Array, default: () => [
    { key: 'person_identifier', label: 'شماره پرسنلی', width: 190 },
    { key: 'person_name', label: 'نام', width: 240 },
    { key: 'person_family', label: 'نام خانوادگی', width: 260 },
  ] },
})
const emit = defineEmits(['select', 'sort'])
const widths = ref(Object.fromEntries(props.columns.map(column => [column.key, column.width])))

function rowNumber(index) {
  return ((props.page - 1) * props.pageSize) + index + 1
}

function resizeStart(event, column) {
  if (event.button !== 0) return
  event.currentTarget.setPointerCapture(event.pointerId)
  event.currentTarget.dataset.startX = event.clientX
  event.currentTarget.dataset.startWidth = widths.value[column]
}
function resizeMove(event, column) {
  if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
  widths.value[column] = Math.max(120, Math.min(1000, Number(event.currentTarget.dataset.startWidth) + Number(event.currentTarget.dataset.startX) - event.clientX))
}
function resizeKey(event, column) {
  const distance = event.key === 'ArrowLeft' ? 10 : event.key === 'ArrowRight' ? -10 : 0
  if (!distance) return
  event.preventDefault()
  widths.value[column] = Math.max(120, Math.min(1000, widths.value[column] + distance))
}
function moveRow(event) {
  const rows = Array.from(event.currentTarget.parentElement.querySelectorAll('tr[data-person-id]'))
  const current = rows.indexOf(event.currentTarget)
  let next = current
  if (event.key === 'ArrowDown') next = Math.min(rows.length - 1, current + 1)
  else if (event.key === 'ArrowUp') next = Math.max(0, current - 1)
  else if (event.key === 'Home' || event.key === 'PageUp') next = 0
  else if (event.key === 'End' || event.key === 'PageDown') next = rows.length - 1
  else return
  event.preventDefault()
  rows[next]?.focus()
  if (next !== current) emit('select', props.rows[next], false)
}
</script>

<template>
  <div class="files-grid" :class="{ 'files-grid-fit': fit }" role="region" :aria-label="'جدول ' + ariaLabel" tabindex="0">
    <div class="grid-toolbar">
      <div class="grid-title"><span class="grid-dot" aria-hidden="true"></span><strong>{{ title }}</strong><span class="grid-subtitle">{{ subtitle }}</span></div>
    </div>
    <table role="grid" :aria-label="ariaLabel">
      <colgroup><col class="row-number-column" /><col v-for="column in columns" :key="column.key" :style="fit ? undefined : { width: widths[column.key] + 'px' }"></col></colgroup>
      <thead><tr>
        <th class="row-number-heading" scope="col">ردیف</th>
        <th v-for="column in columns" :key="column.key" scope="col" :aria-sort="sortBy === column.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'">
          <button type="button" class="sort-button" @click="emit('sort', column.key)">{{ column.label }} <span aria-hidden="true">{{ sortBy === column.key ? (sortDir === 'asc' ? '▲' : '▼') : '↕' }}</span></button>
          <span v-if="!fit" class="column-resizer" role="separator" tabindex="0" aria-orientation="vertical" :aria-label="'تغییر عرض ستون ' + column.label" @pointerdown.prevent="resizeStart($event, column.key)" @pointermove="resizeMove($event, column.key)" @keydown="resizeKey($event, column.key)" />
        </th>
      </tr></thead>
      <tbody>
        <tr v-for="(row, index) in rows" :key="row[rowKey]" :data-person-id="row[rowKey]" tabindex="0" :class="{ selected: selectedId === row[rowKey] }" :aria-selected="selectedId === row[rowKey]" @click="emit('select', row, true)" @keydown="moveRow" @keydown.enter.prevent="emit('select', row, true)" @keydown.space.prevent="emit('select', row, true)">
          <td class="row-number"><span>{{ rowNumber(index) }}</span></td>
          <td v-for="column in columns" :key="column.key" :title="row[column.key]"><span class="cell-text">{{ row[column.key] }}</span></td>
        </tr>
        <tr v-if="!rows.length"><td :colspan="columns.length + 1" class="empty"><span class="empty-icon" aria-hidden="true">⌕</span><strong>{{ loading ? 'در حال دریافت اطلاعات...' : emptyText }}</strong><small v-if="!loading && emptyHint">{{ emptyHint }}</small></td></tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.files-grid { max-height: none; overflow-x: auto; overflow-y: hidden; margin-top: 18px; border: 1px solid var(--skin-line, #6b7280); border-radius: 12px; background: var(--skin-panel, #211f2a); box-shadow: 0 9px 20px rgba(0,0,0,.24), inset 0 1px 0 rgba(255,255,255,.08); scrollbar-width: thin; scrollbar-color: var(--skin-accent, #93c5fd) color-mix(in srgb, var(--skin-panel, #211f2a) 70%, transparent); }
.files-grid::-webkit-scrollbar { width: 0; height: 8px; }
.files-grid::-webkit-scrollbar-track { background: color-mix(in srgb, var(--skin-panel, #211f2a) 70%, transparent); border-radius: 999px; }
.files-grid::-webkit-scrollbar-thumb { background: var(--skin-accent, #93c5fd); border-radius: 999px; }
.grid-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 13px 16px; border-bottom: 1px solid var(--skin-line, #4b4652); background: color-mix(in srgb, var(--skin-text, #e4e8f2) 5%, var(--skin-panel, #211f2a)); }
.grid-title { display: flex; align-items: center; gap: 9px; min-width: 0; }
.grid-title strong { font-size: .92rem; white-space: nowrap; }
.grid-subtitle { color: var(--skin-muted, #91a2bc); font-size: .76rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.grid-dot { width: 8px; height: 8px; flex: 0 0 auto; border-radius: 50%; background: var(--skin-accent, #93c5fd); box-shadow: 0 0 0 4px color-mix(in srgb, var(--skin-accent, #93c5fd) 18%, transparent), 0 0 12px color-mix(in srgb, var(--skin-accent, #93c5fd) 60%, transparent); }
table { width: max-content; min-width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; text-align: right; font-size: 13px; }
.files-grid-fit { overflow-x: hidden; }
.files-grid-fit table { width: 100%; min-width: 0; }
.row-number-column { width: 62px; }
th { position: sticky; top: 0; z-index: 1; height: 44px; background: color-mix(in srgb, var(--skin-text, #e4e8f2) 14%, var(--skin-panel, #211f2a)); border-bottom: 1px solid var(--skin-line, #77717e); box-shadow: inset 0 1px 0 rgba(255,255,255,.14), inset 0 -3px 5px rgba(0,0,0,.15), 0 3px 6px rgba(0,0,0,.22); }
.row-number-heading { width: 62px; color: var(--skin-muted, #91a2bc); text-align: center; font-size: .74rem; }
th, td { border-left: 1px solid var(--skin-line, #625c6a); }
th:last-child, td:last-child { border-left: 0; }
.sort-button { display: flex; align-items: center; justify-content: space-between; width: 100%; height: 44px; padding: 0 12px; color: inherit; background: transparent; border: 0; font: inherit; font-weight: 700; text-align: right; cursor: pointer; }
.sort-button:hover { background: color-mix(in srgb, var(--skin-accent, #93c5fd) 12%, transparent); }
.column-resizer { position: absolute; top: 0; bottom: 0; left: -4px; z-index: 2; width: 9px; cursor: col-resize; touch-action: none; }
.column-resizer:focus-visible, .sort-button:focus-visible { outline: 2px solid var(--skin-accent, #93c5fd); outline-offset: -2px; }
td { height: 40px; padding: 0 12px; border-bottom: 1px solid var(--skin-line, #4b4652); box-shadow: inset 0 1px 0 rgba(255,255,255,.06), inset 0 -3px 5px rgba(0,0,0,.1); }
.row-number { width: 62px; padding: 0; color: var(--skin-muted, #91a2bc); text-align: center; font-size: .75rem; }
.row-number span { display: inline-grid; place-items: center; width: 27px; height: 25px; border: 1px solid color-mix(in srgb, var(--skin-line, #4b4652) 80%, transparent); border-radius: 7px; background: color-mix(in srgb, var(--skin-text, #e4e8f2) 5%, transparent); }
tbody tr:nth-child(odd) { background: color-mix(in srgb, var(--skin-text, #e4e8f2) 4%, var(--skin-panel, #211f2a)); }
tbody tr:nth-child(even) { background: color-mix(in srgb, var(--skin-text, #e4e8f2) 9%, var(--skin-panel, #211f2a)); }
tbody tr[data-person-id] { cursor: pointer; }
tbody tr[data-person-id]:hover { background: color-mix(in srgb, var(--skin-accent, #93c5fd) 20%, var(--skin-panel, #211f2a)); }
tbody tr.selected { background: color-mix(in srgb, var(--skin-accent, #93c5fd) 32%, var(--skin-panel, #211f2a)); }
tbody tr.selected td { box-shadow: inset 0 1px 0 rgba(255,255,255,.18), inset 0 -3px 6px rgba(0,0,0,.2); }
tbody tr:focus-visible { outline: 2px solid var(--skin-accent, #93c5fd); outline-offset: -2px; }
.cell-text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.empty { height: 128px; text-align: center; color: var(--skin-muted, #91a2bc); }
.empty strong, .empty small { display: block; }
.empty small { margin-top: 7px; font-size: .75rem; }
.empty-icon { display: block; margin-bottom: 7px; color: var(--skin-accent, #93c5fd); font-size: 1.5rem; }
@media (max-width: 700px) { .grid-toolbar { align-items: flex-start; flex-direction: column; gap: 8px; } .grid-subtitle { display: none; } }
</style>
