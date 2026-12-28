<script setup>
import UiLoading from './UiLoading.vue'

defineProps({
  caption: { type: String, required: true },
  columns: { type: Array, required: true },
  rows: { type: Array, default: () => [] },
  rowKey: { type: [String, Function], default: 'id' },
  busy: Boolean,
  loadingText: { type: String, default: 'در حال خواندن فهرست…' },
  emptyText: { type: String, default: 'موردی برای نمایش نیست.' },
})
</script>

<template>
  <div class="ds-table-region" role="region" :aria-label="`ناحیهٔ جدول: ${caption}`" tabindex="0">
    <table class="ds-data-table" :aria-busy="busy || undefined">
      <caption>{{ caption }}</caption>
      <thead><tr><th v-for="column in columns" :key="column.key" scope="col">{{ column.label }}</th></tr></thead>
      <tbody>
        <tr v-if="busy || !rows.length">
          <td :colspan="Math.max(1, columns.length)">
            <UiLoading v-if="busy" :label="loadingText" />
            <span v-else class="ds-table-empty">{{ emptyText }}</span>
          </td>
        </tr>
        <template v-else>
          <tr v-for="row in rows" :key="typeof rowKey === 'function' ? rowKey(row) : row[rowKey]">
            <td v-for="column in columns" :key="column.key"><slot :name="`cell-${column.key}`" :row="row" :value="row[column.key]"><bdi>{{ row[column.key] ?? '—' }}</bdi></slot></td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.ds-table-region { min-inline-size: 0; max-inline-size: 100%; overflow-x: auto; border: 1px solid var(--ui-line); border-radius: var(--ui-field-radius); }
.ds-table-region:focus-visible { outline: var(--ui-focus-width) solid var(--ui-focus); outline-offset: 2px; }
.ds-data-table { width: 100%; min-inline-size: 20rem; border-collapse: collapse; color: var(--ui-text); background: var(--ui-surface); }
.ds-data-table caption { text-align: start; padding: .65rem .8rem; font-weight: 700; }
.ds-data-table thead { background: var(--ui-raised); }
.ds-data-table :is(th, td) { padding: .55rem .8rem; text-align: start; border-block-start: 1px solid var(--ui-line); overflow-wrap: anywhere; }
.ds-data-table tbody tr:nth-child(even) { background: var(--ui-subtle); }
.ds-table-empty { color: var(--ui-muted); }
</style>
