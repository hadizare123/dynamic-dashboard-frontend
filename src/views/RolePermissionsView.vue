<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import AccessDeleteDialog from '../components/AccessDeleteDialog.vue'
import RoleRecordGroups from '../components/RoleRecordGroups.vue'
import { adminRequest } from '../api/accessAdminApi'

const roles = ref([]), users = ref([]), resources = ref([])
const roleId = ref(null), formId = ref(null), userId = ref(null), systemId = ref(null)
const activeTab = ref('resources')
const tabs = [
  { id: 'resources', title: 'مجوزهای منابع', description: 'تنظیم دسترسی نقش‌ها', icon: 'M12 3 4 6v6q0 5 8 9 8-4 8-9V6Z M8 12l3 3 5-6' },
  { id: 'groups', title: 'گروه‌های رکورد', description: 'تعیین محدوده داده‌ها', icon: 'M3 7l9-4 9 4-9 4Z M3 12l9 4 9-4 M3 17l9 4 9-4' },
  { id: 'preview', title: 'پیش‌نمایش دسترسی', description: 'بررسی دسترسی کاربر', icon: 'M2 12Q12 -3 22 12 12 27 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0' },
]
function navigateTabs(event, index) {
  const count = tabs.length
  const target = { ArrowLeft: (index + 1) % count, ArrowRight: (index + count - 1) % count, Home: 0, End: count - 1 }[event.key]
  if (target === undefined) return
  event.preventDefault()
  activeTab.value = tabs[target].id
  event.currentTarget.parentElement.children[target].focus()
}
const userQuery = ref(''), userSearchBusy = ref(false), userSearchError = ref(''), userSearched = ref(false)
const userDialog = ref(null), selectedUser = ref(null)
let userSearchRequest = 0, previewRequest = 0
const baseline = ref(new Map()), pending = ref(new Map()), preview = ref(null)
const groupsDirty = ref(false), groupsBusy = ref(false)
const query = ref(''), roleQuery = ref(''), includeInactive = ref(false)
const expandedResources = ref(new Set())
const busy = ref(false), previewBusy = ref(false), error = ref(''), notice = ref(''), previewError = ref('')
const clearTarget = ref(null), clearError = ref('')
const labels = { SYSTEM:'سامانه', MENU:'منو', FORM:'فرم', SECTION:'بخش', FIELD:'فیلد', ACTION:'عملیات', GRID:'گرید', COLUMN:'ستون', TAB:'زبانه', REPORT:'گزارش' }
const index = computed(() => new Map(resources.value.map(r => [r.resourceId, r])))
const children = computed(() => {
  const groups = new Map()
  for (const r of resources.value) {
    const list = groups.get(r.parentId) ?? []
    list.push(r)
    groups.set(r.parentId, list)
  }
  return groups
})
function ancestry(id) {
  const chain = [], seen = new Set([id])
  let parent = index.value.get(id)?.parentId
  while (parent != null && !seen.has(parent) && index.value.has(parent)) {
    seen.add(parent)
    chain.push(index.value.get(parent))
    parent = index.value.get(parent).parentId
  }
  return chain
}
function flatten(root = null) {
  const result = [], seen = new Set()
  function walk(r, depth) {
    if (seen.has(r.resourceId)) return
    seen.add(r.resourceId)
    result.push({ ...r, depth })
    for (const child of children.value.get(r.resourceId) ?? []) walk(child, depth + 1)
  }
  if (root) walk(root, 0)
  else for (const r of resources.value) if (r.parentId == null || !index.value.has(r.parentId)) walk(r, 0)
  return result
}
const tree = computed(() => flatten())
const grantableSystems = computed(() => tree.value.filter(r =>
  r.parentId == null && r.type === 'SYSTEM' && r.isActive && r.allowedLevels.includes(2) &&
  ['dashboard', 'archive'].includes(r.code)))
const selectedSystem = computed(() => grantableSystems.value.find(r => r.resourceId === systemId.value))
const systemTargets = computed(() => selectedSystem.value ? flatten(selectedSystem.value).filter(r =>
  r.isActive && r.allowedLevels.includes(2) && ancestry(r.resourceId).every(parent => parent.isActive)
) : [])
const forms = computed(() => tree.value.filter(r => r.type === 'FORM' && r.isActive))
const activeForm = computed(() => index.value.get(formId.value))
const branch = computed(() => activeForm.value ? flatten(activeForm.value) : tree.value)
const visibleRows = computed(() => {
  const text = query.value.trim().toLowerCase()
  const candidates = branch.value.filter(r => includeInactive.value || r.isActive)
  if (!text) return candidates
  const shown = new Set()
  for (const r of candidates) if (`${r.title} ${r.code}`.toLowerCase().includes(text)) {
    shown.add(r.resourceId)
    for (const parent of ancestry(r.resourceId)) shown.add(parent.resourceId)
  }
  return candidates.filter(r => shown.has(r.resourceId))
})
const visibleParents = computed(() => {
  const ids = new Set(visibleRows.value.map(row => row.resourceId))
  return new Map(visibleRows.value.map(row => [
    row.resourceId,
    ancestry(row.resourceId).find(parent => ids.has(parent.resourceId))?.resourceId ?? null,
  ]))
})
const expandableResources = computed(() => new Set([...visibleParents.value.values()].filter(id => id != null)))
const displayedResources = computed(() => visibleRows.value.filter(row => {
  let parent = visibleParents.value.get(row.resourceId)
  while (parent != null) {
    if (!expandedResources.value.has(parent)) return false
    parent = visibleParents.value.get(parent)
  }
  return true
}))
function toggleResource(id) {
  const next = new Set(expandedResources.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expandedResources.value = next
}
watch([query, formId, includeInactive], () => {
  expandedResources.value = query.value.trim() ? new Set(expandableResources.value) : new Set()
})
const selectedRole = computed(() => roles.value.find(r => r.roleId === roleId.value))
const clearDisabled = computed(() => !selectedRole.value || busy.value || previewBusy.value || !!pending.value.size || !baseline.value.size)
const visibleRoles = computed(() => roles.value.filter(r => `${r.title} ${r.code}`.toLowerCase().includes(roleQuery.value.trim().toLowerCase())))
const decisions = computed(() => new Map((preview.value?.decisions ?? []).map(d => [d.resourceId, d])))
const previewRoles = computed(() => new Map((preview.value?.roles ?? []).map(r => [r.roleId, r.title])))
const previewRows = computed(() => tree.value.filter(r => {
  const d = decisions.value.get(r.resourceId)
  return d && d.effectiveLevel > 0
}))
const fullDisabled = computed(() => busy.value || !activeForm.value || ancestry(formId.value).some(r => !r.isActive))

function levelName(level, type) {
  if (level === 2) return 'باز'
  if (level === 1) return type === 'ACTION' ? 'نمایش، بدون امکان اجرا' : 'فقط‌خواندنی'
  return 'بدون مجوز / پنهان'
}
function levelOf(id) { return pending.value.has(id) ? pending.value.get(id) : (baseline.value.get(id) ?? null) }
function setLevel(id, level) {
  if ((baseline.value.get(id) ?? null) === level) pending.value.delete(id)
  else pending.value.set(id, level)
  notice.value = ''
}
function grantForm() {
  if (fullDisabled.value) return
  for (const r of branch.value) if (r.isActive) setLevel(r.resourceId, 2)
  // Open the path to this form, without granting anything to sibling forms.
  for (const parent of ancestry(formId.value)) setLevel(parent.resourceId, 2)
  notice.value = 'فرم، مسیر والد و منابع فعال فعلی آمادهٔ ذخیره‌اند. حالا می‌توانید موارد دلخواه را محدود کنید.'
}
function grantSystem() {
  if (!selectedRole.value || busy.value || previewBusy.value || !systemTargets.value.length) return
  const { title } = selectedSystem.value
  const targets = systemTargets.value
  const needsSave = targets.some(r => baseline.value.get(r.resourceId) !== 2)
  for (const r of targets) setLevel(r.resourceId, 2)
  notice.value = needsSave
    ? `ورود و منابع فعال «${title}» روی «باز» تنظیم شدند. برای ثبت، «ذخیرهٔ مجوزها» را بزنید.`
    : `ورود و منابع فعال «${title}» از قبل با سطح «باز» ذخیره شده‌اند.`
}
function setBaseline(rows) {
  baseline.value = new Map(rows.map(r => [r.resourceId, r.accessLevel]))
  pending.value = new Map()
}
async function load() {
  busy.value = true; error.value = ''; notice.value = ''; preview.value = null
  try {
    const [r, c] = await Promise.all([adminRequest('/roles'), adminRequest('/resources?include_inactive=true')])
    const selected = r.some(item => item.roleId === roleId.value) ? roleId.value : null
    const saved = selected == null ? [] : await adminRequest(`/roles/${selected}/permissions`)
    roles.value = r; resources.value = c; roleId.value = selected
    if (!forms.value.some(f => f.resourceId === formId.value)) formId.value = null
    if (!selectedSystem.value) systemId.value = null
    setBaseline(saved)
  } catch (e) { error.value = e.message }
  finally { busy.value = false }
}
async function chooseRole(id) {
  if (busy.value || groupsBusy.value || groupsDirty.value || pending.value.size || id === roleId.value) return
  busy.value = true; error.value = ''; notice.value = ''
  try { const rows = await adminRequest(`/roles/${id}/permissions`); setBaseline(rows); roleId.value = id }
  catch (e) { error.value = e.message }
  finally { busy.value = false }
}
async function save() {
  if (busy.value || !pending.value.size || roleId.value == null) return
  busy.value = true; error.value = ''; notice.value = ''
  const changes = [...pending.value].map(([resourceId, accessLevel]) => ({ resourceId, accessLevel, expectedLevel: baseline.value.get(resourceId) ?? null }))
  try {
    setBaseline(await adminRequest(`/roles/${roleId.value}/permissions`, 'PATCH', { changes }))
    preview.value = null
    notice.value = 'مجوزهای نقش ذخیره شدند.'
  } catch (e) { error.value = e.message }
  finally { busy.value = false }
}
function openClearDialog() {
  if (clearDisabled.value || clearTarget.value) return
  const { roleId: id, title } = selectedRole.value
  const expected = [...baseline.value].map(([resourceId, accessLevel]) => ({ resourceId, accessLevel }))
  clearError.value = ''
  clearTarget.value = { id, title, expected }
}
function closeClearDialog() {
  if (!busy.value) clearTarget.value = null
}
async function confirmClearPermissions() {
  if (!clearTarget.value || clearDisabled.value) return
  const { id, title, expected } = clearTarget.value
  if (id !== roleId.value) return
  busy.value = true; error.value = ''; notice.value = ''; clearError.value = ''
  try {
    const { removed } = await adminRequest(`/roles/${id}/permissions/clear`, 'POST', { expected })
    setBaseline([])
    preview.value = null
    clearTarget.value = null
    notice.value = `${removed.toLocaleString('fa-IR')} مجوز از نقش «${title}» برداشته شد.`
  } catch (e) { clearError.value = e.message }
  finally { busy.value = false }
}
function discard() { pending.value = new Map(); error.value = ''; notice.value = '' }
watch(userQuery, () => {
  userSearchRequest++
  previewRequest++
  users.value = []
  userId.value = null
  selectedUser.value = null
  if (userDialog.value?.open) userDialog.value.close()
  preview.value = null
  previewBusy.value = false
  previewError.value = ''
  userSearchError.value = ''
  userSearched.value = false
  userSearchBusy.value = false
})
async function searchUsers() {
  const term = userQuery.value.trim()
  if (!term || busy.value || previewBusy.value) return
  const request = ++userSearchRequest
  userSearchBusy.value = true; userSearchError.value = ''; userSearched.value = false
  previewRequest++
  users.value = []; userId.value = null; selectedUser.value = null; preview.value = null; previewError.value = ''
  try {
    const found = await adminRequest(`/users/search?q=${encodeURIComponent(term)}`)
    if (request !== userSearchRequest) return
    users.value = found; userSearched.value = true
    if (found.length === 1) {
      userSearchBusy.value = false
      await chooseUser(found[0])
    } else if (found.length > 1) {
      await nextTick()
      if (request === userSearchRequest && !userDialog.value?.open) userDialog.value?.showModal()
    }
  } catch (e) { if (request === userSearchRequest) userSearchError.value = e.message }
  finally { if (request === userSearchRequest) userSearchBusy.value = false }
}
async function chooseUser(user) {
  if (userDialog.value?.open) userDialog.value.close()
  selectedUser.value = user
  userId.value = user.userId
  await loadPreview()
}
async function loadPreview() {
  if (!userId.value || previewBusy.value || busy.value) return
  const request = ++previewRequest
  previewBusy.value = true; previewError.value = ''; preview.value = null
  try {
    const result = await adminRequest(`/users/${userId.value}/permission-preview`)
    if (request === previewRequest) preview.value = result
  } catch (e) { if (request === previewRequest) previewError.value = e.message }
  finally { if (request === previewRequest) previewBusy.value = false }
}
function blocker(d) { return index.value.get(d.blockedByResourceId)?.title ?? 'والد ناموجود' }
function sources(d) { return d.sourceRoleIds.map(id => previewRoles.value.get(id)).filter(Boolean).join('، ') }
onBeforeRouteLeave(() => !groupsBusy.value && (!(pending.value.size || groupsDirty.value) || window.confirm('تغییرات ذخیره نشده‌اند. از صفحه خارج می‌شوید؟')))
onMounted(load)
</script>

<template>
  <main class="users-page permissions-page">
    <header class="permission-heading">
      <h1>مجوزهای نقش‌ها</h1>
      <button v-if="activeTab === 'resources'" type="button" :disabled="busy || previewBusy || groupsBusy || groupsDirty || !!pending.size" @click="load">بازخوانی مجوزها</button>
    </header>
    <div class="permission-tabs" role="tablist" aria-label="مدیریت دسترسی" dir="rtl">
      <button v-for="(tab, index) in tabs" :key="tab.id" type="button" role="tab"
        :id="'tab-' + tab.id" :aria-controls="'panel-' + tab.id"
        :aria-selected="activeTab === tab.id" :tabindex="activeTab === tab.id ? 0 : -1"
        @click="activeTab = tab.id" @keydown="navigateTabs($event, index)">
        <span class="tab-icon"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="tab.icon" /></svg></span>
        <span class="tab-text">
          <span class="tab-title">{{ tab.title }}</span>
          <span class="tab-description">{{ tab.description }}</span>
          <span v-if="tab.id === 'resources' && pending.size" class="tab-pending">{{ pending.size.toLocaleString('fa-IR') }} تغییر ذخیره‌نشده</span>
        </span>
      </button>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="notice" class="success" role="status">{{ notice }}</p>
    <p v-if="busy" role="status">در حال پردازش…</p>
    <p v-if="!busy && !resources.length" class="hint">منبعی ثبت نشده است. ابتدا همگام‌سازی شناسنامهٔ فاز دو را انجام دهید.</p>

    <div v-show="activeTab !== 'preview'" class="users-layout">
      <section class="skin-panel" aria-labelledby="permission-roles">
        <h2 id="permission-roles">انتخاب نقش</h2>
        <label>جست‌وجوی نقش<input v-model="roleQuery" type="search" placeholder="عنوان یا کد نقش" /></label>
        <p v-if="!busy && !visibleRoles.length" class="hint">نقشی برای نمایش یافت نشد.</p>
        <div class="role-list" aria-label="فهرست نقش‌ها">
          <button v-for="role in visibleRoles" :key="role.roleId" type="button" :aria-pressed="roleId === role.roleId"
            :disabled="busy || groupsBusy || groupsDirty || !!pending.size" @click="chooseRole(role.roleId)">{{ role.title }} <small dir="ltr">{{ role.code }}</small></button>
        </div>
        <p v-if="pending.size || groupsDirty" class="hint">برای انتخاب نقش دیگر، تغییرات را ذخیره یا لغو کنید.</p>
      </section>
      <section v-show="activeTab === 'resources'" id="panel-resources" role="tabpanel" class="skin-panel" aria-labelledby="tab-resources">
        <h2>منابع و سطح مجوز <span v-if="selectedRole">· {{ selectedRole.title }}</span></h2>
        <div class="filters">
          <label>محدودهٔ نمایش<select v-model="formId" :disabled="busy"><option :value="null">همهٔ منابع</option><option v-for="form in forms" :key="form.resourceId" :value="form.resourceId">{{ ancestry(form.resourceId).at(-1)?.title }} — {{ form.title }}</option></select></label>
          <label>جست‌وجوی منابع<input v-model="query" type="search" placeholder="عنوان یا کد منبع" /></label>
        </div>
        <label class="toggle inactive-toggle"><input v-model="includeInactive" type="checkbox" /> نمایش منابع غیرفعال</label>
        <p v-if="roleId == null" class="hint">برای تنظیم مجوز، یک نقش انتخاب کنید.</p>
        <template v-else>
          <fieldset v-if="grantableSystems.length" class="system-grant" :disabled="busy || previewBusy">
            <legend>تخصیص گروهی مجوز سامانه</legend>
            <div class="actions">
              <label>سامانه
                <select v-model="systemId">
                  <option :value="null">سامانه را انتخاب کنید</option>
                  <option v-for="system in grantableSystems" :key="system.resourceId" :value="system.resourceId">{{ system.title }}</option>
                </select>
              </label>
              <button type="button" :disabled="!systemTargets.length" @click="grantSystem">دسترسی کامل به سامانه</button>
            </div>
             </fieldset>
          <div class="actions form-actions">
            <button type="button" :disabled="fullDisabled" @click="grantForm">دسترسی کامل به فرم</button>
            <small v-if="!activeForm">ابتدا یک فرم را از «محدودهٔ نمایش» انتخاب کنید.</small>
            <small v-else-if="!busy && fullDisabled">یکی از والدهای فرم غیرفعال است.</small>
            <small v-else>همهٔ منابع فعال فعلی این فرم را باز می‌کند و محدودیت‌های همین فرم را بازنشانی می‌کند.</small>
          </div>
          <div v-if="visibleRows.length" class="tree-actions">
            <button type="button" @click="expandedResources = new Set(expandableResources)">باز کردن همه</button>
            <button type="button" @click="expandedResources = new Set()">جمع کردن همه</button>
          </div>
          <div v-if="visibleRows.length" class="resource-list" aria-label="درخت منابع">
            <div v-for="r in displayedResources" :key="r.resourceId" class="resource-row" :style="{ '--indent': Math.min(r.depth, 7) }">
              <div class="resource-node">
                <button v-if="expandableResources.has(r.resourceId)" type="button" class="resource-toggle"
                  :aria-expanded="expandedResources.has(r.resourceId)"
                  :aria-label="`${expandedResources.has(r.resourceId) ? 'جمع کردن' : 'باز کردن'} ${r.title}`"
                  @click="toggleResource(r.resourceId)">{{ expandedResources.has(r.resourceId) ? '▾' : '◂' }}</button>
                <span v-else class="resource-leaf" aria-hidden="true">•</span>
                <div class="resource-title"><strong>{{ r.title }}</strong><small>{{ labels[r.type] }}<template v-if="!r.isActive"> · غیرفعال</template></small><small class="resource-code" dir="ltr">{{ r.code }}</small></div>
              </div>
              <select :aria-label="`مجوز: ${r.title}`" :value="levelOf(r.resourceId) ?? ''" :disabled="busy || (!r.isActive && levelOf(r.resourceId) == null)"
                @change="setLevel(r.resourceId, $event.target.value === '' ? null : Number($event.target.value))">
                <option value="">{{ levelName(0, r.type) }}</option>
                <option v-if="baseline.get(r.resourceId) === 0 && levelOf(r.resourceId) === 0" :value="0" disabled>پنهان (تخصیص قبلی)</option>
                <option v-for="level in r.allowedLevels.filter(level => level > 0)" :key="level" :value="level" :disabled="!r.isActive">{{ levelName(level, r.type) }}</option>
              </select>
            </div>
          </div>
          <p v-else class="hint">منبعی با این فیلتر پیدا نشد.</p>
          <div class="actions form-actions">
            <button data-action="create" class="primary" type="button" :disabled="busy || previewBusy || !pending.size" @click="save">ذخیرهٔ مجوزها<span v-if="pending.size"> ({{ pending.size }})</span></button>
            <button type="button" :disabled="busy || !pending.size" @click="discard">لغو تغییرات</button>
            <button class="clear-permissions" type="button" :disabled="clearDisabled" @click="openClearDialog">پاک‌کردن همهٔ مجوزهای منابع</button>
          </div>
        </template>
      </section>
      <section v-show="activeTab === 'groups'" id="panel-groups" role="tabpanel" class="skin-panel" aria-labelledby="tab-groups">
        <h2>تخصیص گروه‌های رکورد <span v-if="selectedRole">· {{ selectedRole.title }}</span></h2>
        <RoleRecordGroups :role-id="roleId" :resources="resources" @dirty-change="groupsDirty = $event" @busy-change="groupsBusy = $event" />
      </section>
    </div>

    <section v-show="activeTab === 'preview'" id="panel-preview" role="tabpanel" class="skin-panel preview" aria-labelledby="tab-preview">
      <h2 id="permission-preview">پیش‌نمایش دسترسی مؤثر کاربر</h2>
      <p>نام یا کد کاربر را وارد کنید و Enter بزنید. فقط دسترسی‌های ذخیره‌شدهٔ کاربر نمایش داده می‌شوند.</p>
      <div class="actions form-actions">
        <label>جست‌وجوی کاربر<input v-model="userQuery" type="search" maxlength="100" placeholder="نام کاربری یا کد کاربر" @keydown.enter.prevent="searchUsers" /></label>
        <button type="button" :disabled="!userQuery.trim() || userSearchBusy || previewBusy || busy" @click="searchUsers">{{ userSearchBusy ? 'در حال جست‌وجو…' : 'جست‌وجو' }}</button>
        <button v-if="users.length > 1" type="button" :disabled="userSearchBusy || previewBusy || busy" @click="userDialog?.showModal()">انتخاب کاربر</button>
        <button v-if="previewError && userId" type="button" :disabled="previewBusy || busy" @click="loadPreview">تلاش دوباره</button>
      </div>
      <p v-if="previewBusy" role="status">در حال خواندن دسترسی کاربر…</p>
      <p v-if="selectedUser" class="hint">کاربر انتخاب‌شده: {{ selectedUser.username }} ({{ selectedUser.userId }}){{ selectedUser.isActive ? '' : ' · غیرفعال' }}</p>
      <p v-if="userSearchError" class="error" role="alert">{{ userSearchError }}</p>
      <p v-else-if="userSearched && !users.length" class="hint" role="status">کاربری پیدا نشد.</p>
      <dialog ref="userDialog" class="user-search-dialog" aria-labelledby="user-search-title" @click.self="userDialog.close()">
        <h3 id="user-search-title">انتخاب کاربر</h3>
        <p>چند کاربر پیدا شد؛ یکی را انتخاب کنید.</p>
        <p v-if="users.length === 30" class="hint">حداکثر ۳۰ نتیجه نمایش داده می‌شود؛ برای نتیجهٔ دقیق‌تر جست‌وجو را کامل‌تر کنید.</p>
        <div class="user-results">
          <button v-for="user in users" :key="user.userId" type="button" @click="chooseUser(user)">
            <span>{{ user.username }}{{ user.isActive ? '' : ' (غیرفعال)' }}</span><small>{{ user.userId }}</small>
          </button>
        </div>
        <button type="button" @click="userDialog.close()">انصراف</button>
      </dialog>
      <p v-if="pending.size" class="hint">تغییرات ذخیره‌نشده در پیش‌نمایش حساب نمی‌شوند.</p>
      <p v-if="previewError" class="error" role="alert">{{ previewError }}</p>
      <template v-if="preview">
        <p class="roles-summary">نقش‌های {{ preview.username }}: {{ preview.roles.map(r => r.title).join('، ') || 'بدون نقش' }}</p>
        <p v-if="!preview.isActive" class="hint">این حساب غیرفعال است و اجازهٔ ورود ندارد.</p>
        <p v-else-if="preview.isAdmin" class="hint">این حساب مدیر است و بدون نیاز به تخصیص نقش یا مجوز، دسترسی کامل دارد.</p>
        <div v-if="previewRows.length" class="resource-list">
          <div v-for="r in previewRows" :key="r.resourceId" class="resource-row preview-row" :style="{ '--indent': Math.min(r.depth, 7) }">
            <div class="resource-title"><strong>{{ r.title }}</strong><small>{{ labels[r.type] }}</small></div>
            <div v-if="decisions.get(r.resourceId)" class="decision">
              <strong>{{ levelName(decisions.get(r.resourceId).effectiveLevel, r.type) }}</strong>
              <small v-if="decisions.get(r.resourceId).reason === 'parent_hidden'">مسدود به‌دلیل والد: {{ blocker(decisions.get(r.resourceId)) }}</small>
              <small v-else-if="decisions.get(r.resourceId).reason === 'inactive'">منبع غیرفعال است.</small>
              <small v-else-if="decisions.get(r.resourceId).reason === 'administrator'">دسترسی کامل حساب مدیر</small>
              <small v-else-if="decisions.get(r.resourceId).reason === 'no_grant'">هیچ نقشی برای این منبع مجوز نداده است.</small>
              <small v-if="sources(decisions.get(r.resourceId))">مجوز مستقیم: {{ levelName(decisions.get(r.resourceId).directLevel, r.type) }} · نقش: {{ sources(decisions.get(r.resourceId)) }}</small>
            </div>
          </div>
        </div>
        <p v-else class="hint">منبع قابل دسترسی با این فیلتر پیدا نشد.</p>
      </template>
    </section>
    <AccessDeleteDialog v-if="clearTarget" title="پاک‌کردن همهٔ مجوزهای منابع"
      description="این کار قابل بازگردانی خودکار نیست و مجوزهای منابع غیرفعال و خارج از فیلتر را هم پاک می‌کند. اگر کنترل دسترسی سامانه‌ها فعال باشد، کاربران ممکن است دسترسی ورود به سامانه را از دست بدهند. خود نقش و تخصیص کاربران به آن حذف نمی‌شود."
      :item="`نقش: ${clearTarget.title}`" confirm-label="پاک‌کردن مجوزها" busy-label="در حال پاک‌کردن…"
      :busy="busy" :error="clearError" @cancel="closeClearDialog" @confirm="confirmClearPermissions">
      <template #detail>{{ clearTarget.expected.length.toLocaleString('fa-IR') }} مجوز ذخیره‌شده</template>
    </AccessDeleteDialog>
  </main>
</template>

<style scoped>
.permissions-page .users-layout { grid-template-columns: minmax(180px, 240px) minmax(0, 1fr); gap: 16px; }
.permissions-page .skin-panel { min-width: 0; }
.permission-heading { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; min-height:46px; margin-bottom:16px; }
.permission-tabs, .permissions-page .preview { background:var(--access-panel); border:1px solid var(--access-line); border-radius:16px; }
.permission-tabs { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; padding:8px; margin-bottom:18px; }
.permissions-page .permission-tabs button[role=tab] { position:relative; display:flex; align-items:center; justify-content:flex-start; gap:12px; min-width:0; min-height:76px; padding:12px 16px; text-align:right; border:1px solid transparent; border-radius:11px; background:transparent; color:var(--access-text); cursor:pointer; transition:background .18s, border-color .18s; }
.permissions-page .permission-tabs button[role=tab]:hover { background:var(--access-selection); }
.permissions-page .permission-tabs button[aria-selected=true] { background:var(--access-selection); border-color:color-mix(in srgb, var(--access-accent) 55%, transparent); box-shadow:inset 0 -3px var(--access-accent); }
.tab-icon { display:grid; place-items:center; flex:none; width:42px; height:42px; border-radius:11px; background:var(--access-raised); color:var(--access-muted); }
button[aria-selected=true] .tab-icon { background:color-mix(in srgb, var(--access-accent) 20%, var(--access-panel)); color:var(--access-accent); }
.tab-text { display:flex; flex-direction:column; gap:4px; min-width:0; }
.tab-title { font-size:14px; font-weight:700; }
.tab-description { color:var(--access-muted); font-size:12px; line-height:1.5; }
.tab-pending { color:var(--access-warning); font-size:11px; }
.permissions-page h2 span { color:var(--access-accent); overflow-wrap:anywhere; }
.permissions-page .preview { padding:24px; }
.preview > p { margin-block:10px; color:var(--access-muted); }
.preview .form-actions label { flex:1 1 240px; min-width:0; }
.permissions-page .roles-summary { margin-bottom:14px; }
@media (max-width:720px) {
  .permissions-page .permission-tabs button[role=tab] { flex-direction:column; justify-content:center; text-align:center; padding:10px 4px; gap:6px; }
  .tab-icon { width:34px; height:34px; }
  .tab-title { font-size:12px; }
  .tab-description { display:none; }
  .permissions-page .users-layout > .skin-panel { padding:14px; }
}
.role-list { display: grid; gap: 8px; margin-top: 12px; max-height: 340px; overflow: auto; padding: 3px; }
.role-list button { text-align: start; overflow-wrap: anywhere; }
.role-list button[aria-pressed='true'] { border-color:var(--access-accent); background:var(--access-selection); font-weight:700; }
.role-list small { text-align: right; }
.filters { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.system-grant { min-width: 0; padding: 10px 12px; margin: 12px 0; border: 1px solid var(--skin-border, #536078); border-radius: 10px; }
.system-grant legend { padding-inline: 6px; font-weight: 600; }
.system-grant .actions { align-items: end; }
.inactive-toggle, .form-actions { margin: 12px 0; }
.permissions-page button.clear-permissions:not(:disabled) { color: #e05165; border-color: #e05165; }
.tree-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
.user-search-dialog { width: min(27rem, calc(100vw - 2rem)); max-height: min(80dvh, 35rem); margin: auto; padding: 20px; border: 1px solid var(--access-line); border-radius: 16px; background: var(--access-panel); color: var(--access-text); }
.user-search-dialog::backdrop { background: #0009; }
.user-search-dialog h3 { font-weight: 700; font-size: 1.1rem; }
.user-search-dialog p { margin: 10px 0; }
.user-results { display: grid; gap: 7px; max-height: 45dvh; overflow-y: auto; margin: 12px 0; }
.user-results button { display: flex; justify-content: space-between; gap: 12px; text-align: start; }
.user-results small { direction: ltr; }
.tree-actions button { font-size: .8rem; padding: 4px 9px; }
.resource-list { max-height: 440px; overflow: auto; border-block: 1px solid #82809255; }
.resource-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(145px, 205px); gap: 12px; align-items: center; border-bottom: 1px solid #82809233; padding: 8px; padding-inline-start: calc(8px + var(--indent) * 11px); }
.resource-row:last-child { border-bottom: 0; }
.resource-title, .decision { min-width: 0; overflow-wrap: anywhere; }
.resource-node { display: flex; align-items: center; gap: 6px; min-width: 0; }
.permissions-page .resource-toggle { flex: none; width: 30px; height: 30px; padding: 0; text-align: center; font-size: 1rem; }
.resource-leaf { flex: none; width: 30px; text-align: center; color: #a5b4c8; }
.resource-code { text-align: right; }
.preview-row { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.preview .form-actions { align-items: end; }
.preview .form-actions .toggle { align-self: center; }
@media (max-width: 950px) { .permissions-page .users-layout { grid-template-columns: 1fr; } .role-list { max-height: 175px; } }
@media (max-width: 540px) { .filters, .resource-row { grid-template-columns: 1fr; gap: 5px; } .permissions-page .preview { padding: 14px; } }
</style>
