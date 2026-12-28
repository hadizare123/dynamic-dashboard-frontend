<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { UiButton, UiPanel, UiPagination, UiTable } from '../shared/ui'

const columns = [
  { key: 'name', label: 'نام سند' },
  { key: 'category', label: 'دسته‌بندی' },
  { key: 'code', label: 'شناسه' },
]
const examples = [
  { id: 1, name: 'ابلاغ داخلی', category: 'اداری', code: 'DOC-001' },
  { id: 2, name: 'فرم مرخصی', category: 'پرسنلی', code: 'DOC-002' },
  { id: 3, name: 'گواهی اشتغال', category: 'پرسنلی', code: 'DOC-003' },
  { id: 4, name: 'درخواست خرید', category: 'مالی', code: 'DOC-004' },
  { id: 5, name: 'صورت‌جلسهٔ تحویل مدارک', category: 'اداری', code: 'DOC-005' },
]
const page = ref(1), busy = ref(false), empty = ref(false)
const perPage = 2
const pages = computed(() => empty.value ? 0 : Math.ceil(examples.length / perPage))
const rows = computed(() => empty.value ? [] : examples.slice((page.value - 1) * perPage, page.value * perPage))
let timer
function changePage(next) {
  if (busy.value) return
  busy.value = true
  timer = setTimeout(() => {
    page.value = next
    busy.value = false
  }, 500)
}
function toggleEmpty() {
  empty.value = !empty.value
  page.value = 1
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <UiPanel title="جدول و صفحه‌بندی">
    <template #actions><code>UI 3.4</code></template>
    <div class="table-demo">
      <div><UiButton variant="secondary" :disabled="busy" @click="toggleEmpty">{{ empty ? 'بازگرداندن داده‌ها' : 'نمایش حالت خالی' }}</UiButton></div>
      <UiTable caption="اسناد آزمایشی" :columns="columns" :rows="rows" :busy="busy">
        <template #cell-code="{ value }"><bdi dir="ltr">{{ value }}</bdi></template>
      </UiTable>
      <UiPagination :page="page" :pages="pages" :busy="busy" label="صفحه‌بندی اسناد آزمایشی" @update:page="changePage" />
    </div>
  </UiPanel>
</template>

<style scoped>
.table-demo { display: grid; grid-template-columns: minmax(0, 1fr); gap: .75rem; }
</style>
