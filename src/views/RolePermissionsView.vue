<script setup>
import { computed, onMounted, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import AccessDeleteDialog from '../components/AccessDeleteDialog.vue'
import { adminRequest } from '../api/accessAdminApi'

const roles = ref([]), users = ref([]), resources = ref([])
const roleId = ref(null), formId = ref(null), userId = ref(null), systemId = ref(null)
const baseline = ref(new Map()), pending = ref(new Map()), preview = ref(null)
const query = ref(''), roleQuery = ref(''), includeInactive = ref(false), accessibleOnly = ref(false)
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
const selectedRole = computed(() => roles.value.find(r => r.roleId === roleId.value))
const clearDisabled = computed(() => !selectedRole.value || busy.value || previewBusy.value || !!pending.value.size || !baseline.value.size)
const visibleRoles = computed(() => roles.value.filter(r => `${r.title} ${r.code}`.toLowerCase().includes(roleQuery.value.trim().toLowerCase())))
const decisions = computed(() => new Map((preview.value?.decisions ?? []).map(d => [d.resourceId, d])))
const previewRoles = computed(() => new Map((preview.value?.roles ?? []).map(r => [r.roleId, r.title])))
const previewRows = computed(() => visibleRows.value.filter(r => {
  const d = decisions.value.get(r.resourceId)
  return d && (!accessibleOnly.value || d.effectiveLevel > 0)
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
    const [r, u, c] = await Promise.all([adminRequest('/roles'), adminRequest('/users'), adminRequest('/resources?include_inactive=true')])
    const selected = r.some(item => item.roleId === roleId.value) ? roleId.value : null
    const saved = selected == null ? [] : await adminRequest(`/roles/${selected}/permissions`)
    roles.value = r; users.value = u; resources.value = c; roleId.value = selected
    if (!forms.value.some(f => f.resourceId === formId.value)) formId.value = null
    if (!selectedSystem.value) systemId.value = null
    if (!u.some(item => item.userId === userId.value)) userId.value = null
    setBaseline(saved)
  } catch (e) { error.value = e.message }
  finally { busy.value = false }
}
async function chooseRole(id) {
  if (busy.value || pending.value.size || id === roleId.value) return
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
async function loadPreview() {
  if (!userId.value || previewBusy.value || busy.value) return
  previewBusy.value = true; previewError.value = ''; preview.value = null
  try { preview.value = await adminRequest(`/users/${userId.value}/permission-preview`) }
  catch (e) { previewError.value = e.message }
  finally { previewBusy.value = false }
}
function blocker(d) { return index.value.get(d.blockedByResourceId)?.title ?? 'والد ناموجود' }
function sources(d) { return d.sourceRoleIds.map(id => previewRoles.value.get(id)).filter(Boolean).join('، ') }
onBeforeRouteLeave(() => !pending.value.size || window.confirm('تغییرات ذخیره نشده‌اند. از صفحه خارج می‌شوید؟'))
onMounted(load)
</script>

<template>
  <main class="users-page permissions-page">
    <header>
      <h1>مجوزهای نقش‌ها</h1>
      <p>سطح «باز» برای ردیف سامانه، مجوز ورود آن سامانه است و پس از فعال‌سازی کنترل دسترسی سامانه‌ها اعمال می‌شود. مجوزهای فرم‌ها و جزئیات داخلشان فعلاً فقط برای پیش‌نمایش‌اند.</p>
    </header>
    <div class="actions top-actions"><button type="button" :disabled="busy || previewBusy || !!pending.size" @click="load">بازخوانی فهرست‌ها و مجوزها</button></div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="notice" class="success" role="status">{{ notice }}</p>
    <p v-if="busy" role="status">در حال پردازش…</p>
    <p v-if="!busy && !resources.length" class="hint">منبعی ثبت نشده است. ابتدا همگام‌سازی شناسنامهٔ فاز دو را انجام دهید.</p>

    <div class="users-layout">
      <section class="skin-panel" aria-labelledby="permission-roles">
        <h2 id="permission-roles">انتخاب نقش</h2>
        <label>جست‌وجوی نقش<input v-model="roleQuery" type="search" placeholder="عنوان یا کد نقش" /></label>
        <p v-if="!busy && !visibleRoles.length" class="hint">نقشی برای نمایش یافت نشد.</p>
        <div class="role-list" aria-label="فهرست نقش‌ها">
          <button v-for="role in visibleRoles" :key="role.roleId" type="button" :aria-pressed="roleId === role.roleId"
            :disabled="busy || !!pending.size" @click="chooseRole(role.roleId)">{{ role.title }} <small dir="ltr">{{ role.code }}</small></button>
        </div>
        <p v-if="pending.size" class="hint">برای انتخاب نقش دیگر، تغییرات را ذخیره یا لغو کنید.</p>
      </section>
      <section class="skin-panel" aria-labelledby="permission-editor">
        <h2 id="permission-editor">منابع و سطح مجوز</h2>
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
            <p class="hint">ورود و همهٔ منابع فعال فعلیِ سامانهٔ انتخاب‌شده، حتی خارج از فیلتر، روی «باز» قرار می‌گیرند. محدودیت‌های همان منابع جایگزین می‌شوند؛ برای ثبت باید مجوزها را ذخیره کنید.</p>
          </fieldset>
          <div class="actions form-actions">
            <button type="button" :disabled="fullDisabled" @click="grantForm">دسترسی کامل به فرم</button>
            <small v-if="!activeForm">ابتدا یک فرم را از «محدودهٔ نمایش» انتخاب کنید.</small>
            <small v-else-if="!busy && fullDisabled">یکی از والدهای فرم غیرفعال است.</small>
            <small v-else>همهٔ منابع فعال فعلی این فرم را باز می‌کند و محدودیت‌های همین فرم را بازنشانی می‌کند.</small>
          </div>
          <div v-if="visibleRows.length" class="resource-list" aria-label="درخت منابع">
            <div v-for="r in visibleRows" :key="r.resourceId" class="resource-row" :style="{ '--indent': Math.min(r.depth, 7) }">
              <div class="resource-title"><strong>{{ r.title }}</strong><small>{{ labels[r.type] }}<template v-if="!r.isActive"> · غیرفعال</template></small><small class="resource-code" dir="ltr">{{ r.code }}</small></div>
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
            <button class="primary" type="button" :disabled="busy || previewBusy || !pending.size" @click="save">ذخیرهٔ مجوزها<span v-if="pending.size"> ({{ pending.size }})</span></button>
            <button type="button" :disabled="busy || !pending.size" @click="discard">لغو تغییرات</button>
            <button class="clear-permissions" type="button" :disabled="clearDisabled" @click="openClearDialog">پاک‌کردن همهٔ مجوزهای منابع</button>
          </div>
        </template>
      </section>
    </div>

    <section class="skin-panel preview" aria-labelledby="permission-preview">
      <h2 id="permission-preview">پیش‌نمایش دسترسی مؤثر کاربر</h2>
      <p>بر اساس مجوزهای ذخیره‌شده و فیلترهای منابع بالای صفحه؛ نه دسترسی فعلی سامانه.</p>
      <div class="actions form-actions">
        <label>کاربر<select v-model="userId" :disabled="previewBusy || busy" @change="preview = null; previewError = ''"><option :value="null">انتخاب کاربر</option><option v-for="user in users" :key="user.userId" :value="user.userId">{{ user.username }}{{ user.isActive ? '' : ' (غیرفعال)' }}</option></select></label>
        <button type="button" :disabled="!userId || previewBusy || busy" @click="loadPreview">{{ previewBusy ? 'در حال خواندن…' : 'نمایش دسترسی مؤثر' }}</button>
        <label class="toggle"><input v-model="accessibleOnly" type="checkbox" /> فقط منابع قابل دسترسی</label>
      </div>
      <p v-if="pending.size" class="hint">تغییرات ذخیره‌نشده در پیش‌نمایش حساب نمی‌شوند.</p>
      <p v-if="previewError" class="error" role="alert">{{ previewError }}</p>
      <template v-if="preview">
        <p class="roles-summary">نقش‌های {{ preview.username }}: {{ preview.roles.map(r => r.title).join('، ') || 'بدون نقش' }}</p>
        <p v-if="!preview.isActive" class="hint">حساب غیرفعال است؛ نتیجهٔ زیر فقط محاسبهٔ مجوزهای نقش‌هاست.</p>
        <p v-if="preview.isAdmin" class="hint">این حساب مدیر است؛ نتیجهٔ زیر دسترسی مدیریتی فعلی را مدل نمی‌کند.</p>
        <div v-if="previewRows.length" class="resource-list">
          <div v-for="r in previewRows" :key="r.resourceId" class="resource-row preview-row" :style="{ '--indent': Math.min(r.depth, 7) }">
            <div class="resource-title"><strong>{{ r.title }}</strong><small>{{ labels[r.type] }}</small></div>
            <div v-if="decisions.get(r.resourceId)" class="decision">
              <strong>{{ levelName(decisions.get(r.resourceId).effectiveLevel, r.type) }}</strong>
              <small v-if="decisions.get(r.resourceId).reason === 'parent_hidden'">مسدود به‌دلیل والد: {{ blocker(decisions.get(r.resourceId)) }}</small>
              <small v-else-if="decisions.get(r.resourceId).reason === 'inactive'">منبع غیرفعال است.</small>
              <small v-else-if="decisions.get(r.resourceId).reason === 'no_grant'">هیچ نقشی برای این منبع مجوز نداده است.</small>
              <small v-if="sources(decisions.get(r.resourceId))">مجوز مستقیم: {{ levelName(decisions.get(r.resourceId).directLevel, r.type) }} · نقش: {{ sources(decisions.get(r.resourceId)) }}</small>
            </div>
          </div>
        </div>
        <p v-else class="hint">با این فیلتر نتیجه‌ای برای نمایش وجود ندارد.</p>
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
.permissions-page .preview { margin-top: 18px; border: 1px solid #454052; border-radius: 18px; padding: 24px; background: #24212d; }
.permissions-page .top-actions, .permissions-page .roles-summary { margin-bottom: 14px; }
.role-list { display: grid; gap: 8px; margin-top: 12px; max-height: 340px; overflow: auto; padding: 3px; }
.role-list button { text-align: start; overflow-wrap: anywhere; }
.role-list button[aria-pressed='true'] { border-color: #818cf8; background: #6366f130; }
.role-list small { text-align: right; }
.filters { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.system-grant { min-width: 0; padding: 10px 12px; margin: 12px 0; border: 1px solid var(--skin-border, #536078); border-radius: 10px; }
.system-grant legend { padding-inline: 6px; font-weight: 600; }
.system-grant .actions { align-items: end; }
.inactive-toggle, .form-actions { margin: 12px 0; }
.permissions-page button.clear-permissions:not(:disabled) { color: #e05165; border-color: #e05165; }
.resource-list { max-height: 440px; overflow: auto; border-block: 1px solid #82809255; }
.resource-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(145px, 205px); gap: 12px; align-items: center; border-bottom: 1px solid #82809233; padding: 8px; padding-inline-start: calc(8px + var(--indent) * 11px); }
.resource-row:last-child { border-bottom: 0; }
.resource-title, .decision { min-width: 0; overflow-wrap: anywhere; }
.resource-code { text-align: right; }
.preview-row { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.preview .form-actions { align-items: end; }
.preview .form-actions .toggle { align-self: center; }
@media (max-width: 950px) { .permissions-page .users-layout { grid-template-columns: 1fr; } .role-list { max-height: 175px; } }
@media (max-width: 540px) { .filters, .resource-row { grid-template-columns: 1fr; gap: 5px; } .permissions-page .preview { padding: 14px; } }
</style>
