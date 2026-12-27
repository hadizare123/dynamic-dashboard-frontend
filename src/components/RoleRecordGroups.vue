<script setup>
import { computed, ref, watch } from 'vue'
import { adminRequest } from '../api/accessAdminApi'
import { canOpen } from '../api/authApi'

const props = defineProps({
  roleId: { type: Number, default: null },
  resources: { type: Array, default: () => [] },
})
const emit = defineEmits(['dirty-change', 'busy-change'])
const groups = ref([])
const search = ref('')
const busy = ref(false)
const error = ref('')
const notice = ref('')
const changes = ref(new Map())
const page = ref(1)
const pageSize = 10
let requestId = 0
const formTitles = computed(() => new Map(props.resources.filter(resource => resource.type === 'FORM').map(resource => [resource.code, resource.title])))
function normalize(value) {
  return String(value ?? '').trim().toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک')
}
const filtered = computed(() => {
  const term = normalize(search.value)
  return groups.value.filter(group => normalize(formTitles.value.get(group.formCode)).includes(term))
})
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)))
const pageGroups = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch(search, () => { page.value = 1 })
watch(() => changes.value.size, size => emit('dirty-change', size > 0), { immediate: true })
watch(busy, value => emit('busy-change', value), { immediate: true })

watch(() => props.roleId, async roleId => {
  const request = ++requestId
  groups.value = []
  page.value = 1
  changes.value = new Map()
  error.value = ''
  notice.value = ''
  if (roleId == null) { busy.value = false; return }
  busy.value = true
  try {
    const result = await adminRequest(`/roles/${roleId}/record-groups`)
    if (request === requestId) groups.value = result
  } catch (exception) {
    if (request === requestId) error.value = exception.message
  } finally {
    if (request === requestId) busy.value = false
  }
}, { immediate: true })

function toggle(group, event) {
  const next = new Map(changes.value)
  if (event.target.checked === group.assigned) next.delete(group.id)
  else next.set(group.id, event.target.checked)
  changes.value = next
  error.value = ''
  notice.value = ''
}

async function save() {
  if (busy.value || !changes.value.size || props.roleId == null) return
  const roleId = props.roleId
  const request = requestId
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    for (const [id, assigned] of [...changes.value]) {
      await adminRequest(`/roles/${roleId}/record-groups/${id}`, assigned ? 'PUT' : 'DELETE')
      if (request !== requestId) return
      const group = groups.value.find(item => item.id === id)
      if (group) group.assigned = assigned
      const next = new Map(changes.value)
      next.delete(id)
      changes.value = next
    }
    notice.value = 'تخصیص گروه‌های رکورد ثبت شد.'
  } catch (exception) {
    if (request === requestId) {
      error.value = `برخی تغییرات ممکن است ثبت شده باشند. تغییرات باقی‌مانده را دوباره ثبت کنید. ${exception.message}`
    }
  } finally {
    if (request === requestId) busy.value = false
  }
}
</script>

<template>
  <section aria-label="تخصیص گروه رکورد">
    <p v-if="roleId == null" class="hint">ابتدا یک نقش را انتخاب کنید.</p>
    <template v-else>
       <label>جست‌وجوی فرم<input v-model="search" type="search" placeholder="نام فرم" /></label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-if="notice" class="success" role="status">{{ notice }}</p>
      <p v-if="busy" role="status">در حال پردازش…</p>
      <p v-if="!busy && !filtered.length" class="hint">گروه رکوردی پیدا نشد.</p>
      <div v-if="filtered.length" class="group-list" tabindex="0" aria-label="فهرست گروه‌های رکورد">
        <table class="group-table">
          <thead><tr><th scope="col">انتخاب</th><th scope="col">عنوان گروه رکورد</th><th scope="col">نام فرم</th></tr></thead>
          <tbody>
            <tr v-for="group in pageGroups" :key="group.id" :class="{ selected: changes.has(group.id) ? changes.get(group.id) : group.assigned }">
              <td><input type="checkbox" :aria-label="`انتخاب گروه ${group.id} برای ${formTitles.get(group.formCode) || 'فرم نامشخص'}`" :checked="changes.has(group.id) ? changes.get(group.id) : group.assigned" :disabled="busy || !canOpen('portal.settings.permissions.update')" @change="toggle(group, $event)" /></td>
              <td>{{ group.title }}</td>
              <td>{{ formTitles.get(group.formCode) || 'فرم نامشخص' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav v-if="filtered.length" class="group-pagination" aria-label="صفحه‌بندی گروه‌های رکورد">
        <span>{{ filtered.length.toLocaleString('fa-IR') }} گروه · صفحه {{ page.toLocaleString('fa-IR') }} از {{ pageCount.toLocaleString('fa-IR') }}</span>
        <div>
          <button type="button" :disabled="page <= 1" @click="page--">قبلی</button>
          <button type="button" :disabled="page >= pageCount" @click="page++">بعدی</button>
        </div>
      </nav>
      <div class="group-actions">
        <button type="button" class="primary" data-action="create" :disabled="busy || !changes.size || !canOpen('portal.settings.permissions.update')" @click="save">ثبت تغییرات<span v-if="changes.size"> ({{ changes.size.toLocaleString('fa-IR') }})</span></button>
        <button type="button" :disabled="busy || !changes.size" @click="changes = new Map(); error = ''; notice = ''">لغو تغییرات</button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.group-list { max-height:300px; overflow:auto; margin-top:12px; border:1px solid var(--access-line); border-radius:10px; }
.group-table { width:100%; min-width:380px; border-collapse:collapse; text-align:right; }
.group-table th { position:sticky; top:0; background:var(--access-raised); z-index:1; }
.group-table :is(th, td) { padding:10px 12px; border-bottom:1px solid var(--access-line); overflow-wrap:anywhere; }
.group-table tr:last-child td { border-bottom:0; }
.group-table tbody tr:hover, .group-table tbody tr.selected { background:var(--access-selection); }
.group-table input { width:auto; }
.group-pagination { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-top:12px; color:var(--access-muted); font-size:13px; }
.group-pagination div { display:flex; gap:8px; }
.group-actions { display:flex; flex-wrap:wrap; gap:10px; margin-top:16px; }
</style>
