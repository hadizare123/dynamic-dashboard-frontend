<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { apiFetch } from '../api/authApi'
import BaseValueTree from '../components/BaseValueTree.vue'
import DataGrid from '../shared/ui/DataGrid.vue'
import UiButton from '../shared/ui/UiButton.vue'
import UiConfirmDialog from '../shared/ui/UiConfirmDialog.vue'

const entities = ref([])
const entitySearch = ref('')
const entityPage = ref(1)
const entityPageSize = 10
const entitySortBy = ref('created_at')
const entitySortDir = ref('desc')
const loadingEntities = ref(false)
const entityColumns = [{ key: 'name', label: 'نام گروه', width: 320 }]
const values = ref([])
const valueSearch = ref('')
const valuePage = ref(1)
const valuePageSize = 10
const expandedValues = ref(new Set())
const selectedEntity = ref(null)
const entityName = ref('')
const entityEditing = ref(null)
const valueName = ref('')
const valueLink = ref(0)
const valueSequence = ref(0)
const valueParent = ref('')
const valueEditing = ref(null)
const pendingDelete = ref(null)
const busy = ref(false)
const loadingValues = ref(false)
const error = ref('')
const deleteError = ref('')
const message = ref('')
let valuesVersion = 0

const filteredEntities = computed(() => {
  const normalize = value => String(value ?? '').trim().toLocaleLowerCase('fa').replace(/ي/g, 'ی').replace(/ك/g, 'ک')
  const term = normalize(entitySearch.value)
  return entities.value.filter(row => normalize(row.name).includes(term)).sort((first, second) => {
    const comparison = entitySortBy.value === 'created_at'
      ? ((Date.parse(first.created_at) || 0) - (Date.parse(second.created_at) || 0) || first.oc_base_entity_id - second.oc_base_entity_id)
      : first.name.localeCompare(second.name, 'fa')
    return entitySortDir.value === 'asc' ? comparison : -comparison
  })
})
const entityPageCount = computed(() => Math.max(1, Math.ceil(filteredEntities.value.length / entityPageSize)))
const visibleEntities = computed(() => filteredEntities.value.slice((entityPage.value - 1) * entityPageSize, entityPage.value * entityPageSize))
watch(entitySearch, () => { entityPage.value = 1 })
watch(entityPageCount, count => { entityPage.value = Math.min(entityPage.value, count) })

function sortEntities(column) {
  if (entitySortBy.value === column) entitySortDir.value = entitySortDir.value === 'asc' ? 'desc' : 'asc'
  else { entitySortBy.value = column; entitySortDir.value = 'asc' }
  entityPage.value = 1
}

const orderedValues = computed(() => {
  const result = []
  const visited = new Set()
  function addChildren(parent, depth) {
    for (const row of values.value.filter(item => item.parent_id === parent)) {
      if (visited.has(row.oc_base_valuey_id)) continue
      visited.add(row.oc_base_valuey_id)
      result.push({ ...row, depth })
      addChildren(row.oc_base_valuey_id, depth + 1)
    }
  }
  addChildren(null, 0)
  return result
})
const valueTree = computed(() => {
  const nodes = new Map(orderedValues.value.map(row => [row.oc_base_valuey_id, { ...row, children: [] }]))
  const roots = []
  for (const row of orderedValues.value) {
    const node = nodes.get(row.oc_base_valuey_id)
    if (row.parent_id === null) roots.push(node)
    else nodes.get(row.parent_id)?.children.push(node)
  }
  return roots
})
const filteredValueTree = computed(() => {
  const normalize = value => String(value ?? '').trim().toLocaleLowerCase('fa').replace(/ي/g, 'ی').replace(/ك/g, 'ک')
  const term = normalize(valueSearch.value)
  function filter(nodes) {
    return nodes.flatMap(node => {
      const children = filter(node.children)
      return !term || normalize(node.name).includes(term) || children.length ? [{ ...node, children }] : []
    })
  }
  return filter(valueTree.value)
})
const visibleValues = computed(() => {
  const result = []
  function visit(nodes, depth) {
    for (const node of nodes) {
      const expanded = expandedValues.value.has(node.oc_base_valuey_id)
      result.push({ ...node, depth, expanded })
      if (expanded) visit(node.children, depth + 1)
    }
  }
  visit(filteredValueTree.value, 0)
  return result
})
const valuePageCount = computed(() => Math.max(1, Math.ceil(visibleValues.value.length / valuePageSize)))
const pagedValues = computed(() => visibleValues.value.slice((valuePage.value - 1) * valuePageSize, valuePage.value * valuePageSize))
watch(valueSearch, term => {
  const expanded = new Set()
  if (term.trim()) {
    function expand(nodes) { for (const node of nodes) { if (node.children.length) expanded.add(node.oc_base_valuey_id); expand(node.children) } }
    expand(filteredValueTree.value)
  }
  expandedValues.value = expanded
  valuePage.value = 1
})
watch(valuePageCount, count => { valuePage.value = Math.min(valuePage.value, count) })
function toggleValue(id) {
  const expanded = new Set(expandedValues.value)
  if (expanded.has(id)) expanded.delete(id)
  else expanded.add(id)
  expandedValues.value = expanded
}

async function request(path, options) {
  const response = await apiFetch(`/api/base-information${path}`, options)
  const payload = response.status === 204 ? null : await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof payload?.detail === 'string' ? payload.detail : 'درخواست انجام نشد.')
  return payload
}

async function loadEntities() {
  loadingEntities.value = true
  try {
    entities.value = await request('/entities')
    if (selectedEntity.value) selectedEntity.value = entities.value.find(row => row.oc_base_entity_id === selectedEntity.value.oc_base_entity_id) || null
  } finally { loadingEntities.value = false }
}

async function selectEntity(row) {
  const version = ++valuesVersion
  if (selectedEntity.value?.oc_base_entity_id !== row.oc_base_entity_id) {
    valueSearch.value = ''
    expandedValues.value = new Set()
    valuePage.value = 1
  }
  selectedEntity.value = row
  values.value = []
  valueEditing.value = null
  valueName.value = ''
  valueLink.value = 0
  valueSequence.value = 0
  valueParent.value = ''
  error.value = ''
  loadingValues.value = true
  try {
    const result = await request(`/entities/${row.oc_base_entity_id}/values`)
    if (version === valuesVersion) values.value = result
  } catch (exception) {
    if (version === valuesVersion) error.value = exception.message
  } finally {
    if (version === valuesVersion) loadingValues.value = false
  }
}

function resetEntity() { entityName.value = ''; entityEditing.value = null }
function resetValue() { valueName.value = ''; valueLink.value = 0; valueSequence.value = 0; valueParent.value = ''; valueEditing.value = null }
function editEntity(row) { entityEditing.value = row.oc_base_entity_id; entityName.value = row.name }
function editValue(row) { valueEditing.value = row.oc_base_valuey_id; valueName.value = row.name; valueLink.value = Number(row.oc_base_value_link ?? 0); valueSequence.value = Number(row.sequence ?? 0); valueParent.value = row.parent_id ?? '' }
function addChild(row) { valueEditing.value = null; valueName.value = ''; valueLink.value = 0; valueSequence.value = 0; valueParent.value = row.oc_base_valuey_id }

async function saveEntity() {
  if (!entityName.value.trim()) { error.value = 'نام گروه الزامی است.'; return }
  busy.value = true; error.value = ''; message.value = ''
  try {
    const isNew = entityEditing.value === null
    const result = await request(`/entities${isNew ? '' : `/${entityEditing.value}`}`, {
      method: isNew ? 'POST' : 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: entityName.value.trim() }),
    })
    await loadEntities()
    if (isNew) {
      entitySearch.value = ''
      entitySortBy.value = 'created_at'
      entitySortDir.value = 'desc'
      entityPage.value = 1
    }
    await selectEntity(result)
    resetEntity()
    message.value = 'گروه اطلاعات پایه ثبت شد.'
  } catch (exception) { error.value = exception.message } finally { busy.value = false }
}

async function saveValue() {
  if (!selectedEntity.value || !valueName.value.trim()) { error.value = 'نام مقدار الزامی است.'; return }
  busy.value = true; error.value = ''; message.value = ''
  try {
    const entity = selectedEntity.value
    const isNew = valueEditing.value === null
    const saved = await request(`/entities/${entity.oc_base_entity_id}/values${isNew ? '' : `/${valueEditing.value}`}`, {
      method: valueEditing.value === null ? 'POST' : 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: valueName.value.trim(), oc_base_value_link: Number(valueLink.value), sequence: Number(valueSequence.value), parent_id: valueParent.value === '' ? null : Number(valueParent.value) }),
    })
    await selectEntity(entity)
    if (isNew && selectedEntity.value?.oc_base_entity_id === entity.oc_base_entity_id) {
      valueSearch.value = ''
      await nextTick()
      const expanded = new Set(expandedValues.value)
      let parentId = saved.parent_id
      while (parentId !== null) {
        expanded.add(parentId)
        parentId = values.value.find(row => row.oc_base_valuey_id === parentId)?.parent_id ?? null
      }
      expandedValues.value = expanded
      const index = visibleValues.value.findIndex(row => row.oc_base_valuey_id === saved.oc_base_valuey_id)
      if (index >= 0) valuePage.value = Math.floor(index / valuePageSize) + 1
    }
    message.value = 'مقدار اطلاعات پایه ثبت شد.'
  } catch (exception) { error.value = exception.message } finally { busy.value = false }
}

async function remove() {
  const target = pendingDelete.value
  if (!target) return
  busy.value = true; deleteError.value = ''
  try {
    if (target.type === 'entity') {
      await request(`/entities/${target.row.oc_base_entity_id}`, { method: 'DELETE' })
      if (selectedEntity.value?.oc_base_entity_id === target.row.oc_base_entity_id) { valuesVersion++; selectedEntity.value = null; values.value = []; resetValue() }
      if (entityEditing.value === target.row.oc_base_entity_id) resetEntity()
      await loadEntities()
    } else {
      const entity = selectedEntity.value
      await request(`/entities/${entity.oc_base_entity_id}/values/${target.row.oc_base_valuey_id}`, { method: 'DELETE' })
      await selectEntity(entity)
    }
    pendingDelete.value = null
    message.value = 'حذف انجام شد.'
  } catch (exception) { deleteError.value = exception.message } finally { busy.value = false }
}

onMounted(async () => { try { await loadEntities() } catch (exception) { error.value = exception.message } })
</script>

<template>
  <main class="py-8" dir="rtl">
    <header class="mb-6"><h1 class="text-2xl font-bold">اطلاعات پایه</h1><p class="mt-2 text-sm opacity-75">گروه‌ها و مقادیر درختی اطلاعات پایه را مدیریت کنید.</p></header>
    <p v-if="error" class="mb-4 text-rose-400" role="alert">{{ error }}</p>
    <p v-if="message" class="mb-4 text-emerald-400" role="status">{{ message }}</p>
    <details open class="mb-6 rounded-xl border border-slate-500 p-5">
      <summary class="cursor-pointer text-lg font-bold">{{ entityEditing === null ? 'ثبت گروه اطلاعات پایه' : 'ویرایش گروه اطلاعات پایه' }}</summary>
      <form class="mt-4 flex flex-wrap items-end gap-3" @submit.prevent="saveEntity">
        <label class="flex min-w-0 flex-1 items-center gap-2"><span class="whitespace-nowrap">نام <span class="sr-only">الزامی</span></span><input v-model="entityName" class="min-w-0 flex-1 rounded-lg border border-slate-500 bg-transparent p-2" maxlength="150" required /></label>
        <UiButton type="submit" :disabled="busy">{{ entityEditing === null ? 'ثبت گروه' : 'ثبت تغییرات' }}</UiButton>
        <UiButton v-if="entityEditing !== null" variant="secondary" :disabled="busy" @click="resetEntity">انصراف</UiButton>
        <UiButton variant="secondary" :disabled="!selectedEntity || busy" @click="editEntity(selectedEntity)">ویرایش</UiButton>
        <UiButton variant="danger" :disabled="!selectedEntity || busy" @click="pendingDelete = { type: 'entity', row: selectedEntity }; deleteError = ''">حذف</UiButton>
      </form>
    </details>
    <section class="mb-6 rounded-xl border border-slate-500 p-5" aria-label="فهرست گروه‌های اطلاعات پایه">
      <label class="mb-4 flex w-full max-w-xs items-center gap-2" for="entity-search"><span class="whitespace-nowrap">جست‌وجو</span><input id="entity-search" v-model="entitySearch" class="min-w-0 flex-1 rounded-lg border border-slate-500 bg-transparent p-2" type="search" placeholder="نام گروه" /></label>
      <DataGrid fit :rows="visibleEntities" :columns="entityColumns" row-key="oc_base_entity_id" :selected-id="selectedEntity?.oc_base_entity_id" :sort-by="entitySortBy" :sort-dir="entitySortDir" :loading="loadingEntities" :page="entityPage" :page-size="entityPageSize" title="فهرست گروه‌های اطلاعات پایه" aria-label="گروه‌های اطلاعات پایه" empty-text="گروهی یافت نشد." empty-hint="عبارت دیگری را جستجو کنید." @select="selectEntity" @sort="sortEntities" />
      <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span>{{ filteredEntities.length.toLocaleString('fa-IR') }} گروه</span>
        <div class="flex items-center gap-3"><UiButton variant="secondary" :disabled="entityPage <= 1" @click="entityPage--">قبلی</UiButton><span>{{ entityPage.toLocaleString('fa-IR') }} از {{ entityPageCount.toLocaleString('fa-IR') }}</span><UiButton variant="secondary" :disabled="entityPage >= entityPageCount" @click="entityPage++">بعدی</UiButton></div>
      </div>
    </section>
    <section v-if="selectedEntity" class="rounded-xl border border-slate-500 p-5" :aria-label="`اطلاعات پایه ${selectedEntity.name}`">
      <label class="mb-4 flex w-full max-w-xs items-center gap-2" for="value-search"><span class="whitespace-nowrap">جست‌وجو</span><input id="value-search" v-model="valueSearch" class="min-w-0 flex-1 rounded-lg border border-slate-500 bg-transparent p-2" type="search" placeholder="نام مقدار" /></label>
      <form class="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_190px_150px_auto]" @submit.prevent="saveValue">
        <label class="flex min-w-0 flex-col gap-1"><span class="whitespace-nowrap">نام</span><input v-model="valueName" class="min-w-0 w-full rounded-lg border border-slate-500 bg-transparent p-2" maxlength="150" required /></label>
        <label class="flex min-w-0 flex-col gap-1"><span class="whitespace-nowrap">OC_BASE_VALUE_LINK</span><input v-model.number="valueLink" class="min-w-0 w-full rounded-lg border border-slate-500 bg-transparent p-2" type="number" min="0" step="1" required /></label>
        <label class="flex min-w-0 flex-col gap-1"><span class="whitespace-nowrap">sequence</span><input v-model.number="valueSequence" class="min-w-0 w-full rounded-lg border border-slate-500 bg-transparent p-2" type="number" min="0" step="1" required /></label>
        <div class="flex flex-wrap gap-2">
          <UiButton type="submit" :disabled="busy || loadingValues">{{ valueEditing === null ? 'ثبت مقدار' : 'ثبت تغییرات' }}</UiButton>
          <UiButton v-if="valueEditing !== null" variant="secondary" :disabled="busy" @click="resetValue">انصراف</UiButton>
        </div>
      </form>
      <div class="mt-5" aria-label="ساختار درختی مقادیر">
        <p v-if="loadingValues" role="status">در حال دریافت...</p>
        <p v-else-if="!visibleValues.length">{{ valueSearch.trim() ? 'مقداری مطابق جست‌وجو یافت نشد.' : 'مقداری ثبت نشده است.' }}</p>
        <BaseValueTree v-else :nodes="pagedValues" :busy="busy" @toggle="toggleValue" @edit="editValue" @add-child="addChild" @delete="pendingDelete = { type: 'value', row: $event }; deleteError = ''" />
        <div v-if="!loadingValues && visibleValues.length" class="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span>{{ visibleValues.length.toLocaleString('fa-IR') }} مقدار قابل نمایش</span>
          <div class="flex items-center gap-3"><UiButton variant="secondary" :disabled="valuePage <= 1" @click="valuePage--">قبلی</UiButton><span>{{ valuePage.toLocaleString('fa-IR') }} از {{ valuePageCount.toLocaleString('fa-IR') }}</span><UiButton variant="secondary" :disabled="valuePage >= valuePageCount" @click="valuePage++">بعدی</UiButton></div>
        </div>
      </div>
    </section>
    <UiConfirmDialog :open="!!pendingDelete" title="حذف اطلاعات پایه" description="آیا از حذف این مورد اطمینان دارید؟" confirm-label="حذف" busy-label="در حال حذف..." danger :busy="busy" :error="deleteError" @update:open="!$event && (pendingDelete = null)" @confirm="remove"><p v-if="pendingDelete">{{ pendingDelete.row.name }}</p></UiConfirmDialog>
  </main>
</template>
