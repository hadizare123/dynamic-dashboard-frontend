<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { adminRequest } from '../api/accessAdminApi'
import AccessDeleteDialog from '../components/AccessDeleteDialog.vue'

const roles = ref([]), editing = ref(null), pendingDelete = ref(null)
const loading = ref(true), loaded = ref(false), saving = ref(false), deleting = ref(false)
const error = ref(''), message = ref(''), deleteError = ref('')
const locked = computed(() => editing.value !== null || saving.value || deleting.value)
const titleInput = ref(null), roleScroll = ref(null), search = ref(''), page = ref(1)
const pageSize = 5
let editTrigger = null
const emptyForm = () => ({ code: '', title: '', description: '' })
const form = reactive(emptyForm())

function normalize(value) {
  return String(value ?? '').normalize('NFKC').toLowerCase().trim()
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
}
const matchingRoles = computed(() => {
  const query = normalize(search.value)
  return query ? roles.value.filter(role => [role.title, role.code, role.description]
    .some(value => normalize(value).includes(query))) : roles.value
})
const pageCount = computed(() => Math.max(1, Math.ceil(matchingRoles.value.length / pageSize)))
const pageRoles = computed(() => matchingRoles.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch(pageCount, count => { page.value = Math.min(page.value, count) })
watch(search, () => { page.value = 1 })
watch([page, search], () => { if (roleScroll.value) roleScroll.value.scrollTop = 0 })

function reset() {
  editing.value = null
  Object.assign(form, emptyForm())
}
async function startNew() {
  if (locked.value || loading.value || !loaded.value || pendingDelete.value) return
  reset()
  error.value = message.value = ''
  await nextTick()
  titleInput.value?.focus()
}
async function cancelEdit() {
  if (saving.value || editing.value === null) return
  reset()
  error.value = message.value = ''
  const trigger = editTrigger
  editTrigger = null
  await nextTick()
  trigger?.focus({ preventScroll: true })
}
async function edit(role, event) {
  if (locked.value || loading.value || !loaded.value || pendingDelete.value) return
  editTrigger = event.currentTarget
  editing.value = role.roleId
  Object.assign(form, { code: role.code, title: role.title, description: role.description ?? '' })
  error.value = message.value = ''
  await nextTick()
  titleInput.value?.focus()
}

async function load() {
  if (locked.value || pendingDelete.value) return
  loading.value = true
  error.value = ''
  try {
    roles.value = await adminRequest('/roles')
    loaded.value = true
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

async function save() {
  if (loading.value || !loaded.value || saving.value || deleting.value || pendingDelete.value) return
  saving.value = true
  error.value = message.value = ''
  try {
    const id = editing.value
    const updated = await adminRequest(id === null ? '/roles' : `/roles/${id}`, id === null ? 'POST' : 'PUT', { ...form })
    roles.value = [...roles.value.filter(role => role.roleId !== updated.roleId), updated]
      .sort((first, second) => first.title.localeCompare(second.title, 'fa') || first.roleId - second.roleId)
    editTrigger = null
    reset()
    message.value = id === null ? 'نقش جدید ثبت شد.' : 'تغییرات نقش ذخیره شد.'
  } catch (e) {
    error.value = e.message
  } finally {
    saving.value = false
  }
}

function requestDelete(role) {
  if (locked.value || loading.value || !loaded.value || pendingDelete.value) return
  deleteError.value = ''
  pendingDelete.value = role
}
function cancelDelete() {
  if (!deleting.value) pendingDelete.value = null
}
async function confirmDelete() {
  const role = pendingDelete.value
  if (!role || locked.value || loading.value) return
  deleting.value = true
  deleteError.value = error.value = message.value = ''
  try {
    await adminRequest(`/roles/${role.roleId}`, 'DELETE')
    roles.value = roles.value.filter(item => item.roleId !== role.roleId)
    pendingDelete.value = null
    message.value = 'نقش حذف شد.'
  } catch (e) {
    deleteError.value = e.message
  } finally {
    deleting.value = false
  }
}

onMounted(load)
</script>

<template>
  <main class="users-page" dir="rtl">
    <header><h1>تعریف نقش</h1><p>نقش جدید بسازید یا عنوان، کد و توضیحات نقش‌های موجود را ویرایش کنید.</p></header>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" class="success" role="status">{{ message }}</p>
    <div class="users-layout">
      <form class="skin-panel" @submit.prevent="save">
        <h2>{{ editing === null ? 'نقش جدید' : 'ویرایش نقش' }}</h2>
        <fieldset :disabled="loading || !loaded || saving || deleting">
          <label>عنوان نقش<input ref="titleInput" v-model.trim="form.title" required maxlength="120" dir="auto" /></label>
          <label>کد نقش<input v-model.trim="form.code" required maxlength="64" pattern="[a-z][a-z0-9_\-]{0,63}" dir="ltr" placeholder="report_viewer" aria-describedby="role-code-hint" /></label>
          <small id="role-code-hint">با حرف کوچک انگلیسی شروع شود. حروف کوچک انگلیسی، رقم، خط تیره و زیرخط مجازند.</small>
          <label>توضیحات (اختیاری)<textarea v-model.trim="form.description" maxlength="500" rows="3" dir="auto" /></label>
          <div class="actions">
            <button data-action="create" class="primary">{{ saving ? 'در حال ذخیره…' : editing === null ? 'ثبت نقش' : 'ذخیره تغییرات' }}</button>
            <button v-if="editing !== null" type="button" @click="cancelEdit">انصراف</button>
          </div>
        </fieldset>
      </form>
      <section class="skin-panel role-list-panel" :inert="locked">
        <div class="list-header">
          <h2>نقش‌ها <span>{{ roles.length.toLocaleString('fa-IR') }}</span></h2>
          <div class="actions">
           
            <button type="button" :disabled="locked || loading" @click="load">بازخوانی</button>
          </div>
        </div>
        <p v-if="loading" role="status">در حال بارگذاری…</p>
        <p v-else-if="loaded && !roles.length">هنوز نقشی ثبت نشده است.</p>
        <template v-else-if="roles.length">
          <div class="role-grid-search">
            <label for="role-definition-search">جست‌وجوی نقش‌ها</label>
            <input id="role-definition-search" v-model="search" type="search" dir="auto" placeholder="عنوان، کد یا توضیحات نقش…" />
          </div>
          <p v-if="!matchingRoles.length" class="description" role="status">نقشی مطابق جست‌وجو پیدا نشد.</p>
          <div v-else ref="roleScroll" class="role-grid-scroll" role="region" aria-label="گرید نقش‌ها" tabindex="0">
            <article v-for="role in pageRoles" :key="role.roleId" class="role-row" :class="{ selected: editing === role.roleId }">
              <div><strong dir="auto">{{ role.title }}</strong><small><bdi dir="ltr">{{ role.code }}</bdi></small><p v-if="role.description" class="description" dir="auto">{{ role.description }}</p></div>
              <button data-action="edit" type="button" :disabled="locked" @click="edit(role, $event)">ویرایش</button>
              <button data-action="delete" type="button" class="danger" :disabled="locked" @click="requestDelete(role)">حذف</button>
            </article>
          </div>
          <nav v-if="pageCount > 1" class="role-pagination" aria-label="صفحه‌بندی تعریف نقش">
            <button type="button" :disabled="page <= 1" @click="page--">قبلی</button>
            <span aria-live="polite">صفحه {{ page.toLocaleString('fa-IR') }} از {{ pageCount.toLocaleString('fa-IR') }}</span>
            <button type="button" :disabled="page >= pageCount" @click="page++">بعدی</button>
          </nav>
        </template>
      </section>
    </div>
    <AccessDeleteDialog v-if="pendingDelete" title="حذف نقش" description="آیا از حذف این نقش مطمئنید؟ نقشی که به کاربر تخصیص دارد قابل حذف نیست."
      :item="pendingDelete.title" confirm-label="حذف نقش" busy-label="در حال حذف…" :busy="deleting" :error="deleteError"
      @cancel="cancelDelete" @confirm="confirmDelete" />
  </main>
</template>

<style scoped>
.role-list-panel { min-inline-size: 0; align-self: start; }
.role-list-panel[inert] { opacity: .68; }
.role-list-panel .list-header { align-items: center; margin-bottom: 12px; }
.role-list-panel .list-header h2 { margin: 0; }
.role-grid-search { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 10px; font-size: 13px; }
.role-list-panel .role-grid-search input { width: auto; min-inline-size: 0; min-height: 0; flex: 1 1 12rem; padding: 8px 10px; }
.role-grid-scroll { max-block-size: min(24rem, 38vh); overflow: auto; overscroll-behavior: contain; border: 1px solid var(--access-line); border-radius: 4px; }
.users-page .role-row { padding: 10px; border: 0; }
.users-page .role-row + .role-row { border-top: 1px solid var(--access-line); }
.role-row > div { min-inline-size: 0; }
.role-row:hover, .role-row.selected { background: var(--access-selection); }
.role-row.selected { box-shadow: inset -3px 0 var(--access-accent); }
.role-pagination { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 8px; font-size: 13px; }
@media (width > 1050px) {
  .role-list-panel { align-self: stretch; contain: size; min-block-size: 0; display: flex; flex-direction: column; }
  .role-list-panel > :not(.role-grid-scroll) { flex: 0 0 auto; }
  .role-grid-scroll { flex: 0 1 auto; min-block-size: 0; max-block-size: none; }
  .role-pagination { margin-block-start: auto; padding-block-start: 8px; }
}
</style>
