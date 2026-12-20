<script setup>
import { computed, ref, reactive, onMounted, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { apiFetch } from '../api/authApi'
import UserRoleGrid from '../components/UserRoleGrid.vue'
const router = useRouter()
const users = ref([]), actor = ref(null), editing = ref(null)
const userScroll = ref(null), userPage = ref(1), userSearch = ref(''), pageSize = 5
function normalizeUsername(value) {
  return value.normalize('NFKC').toLowerCase().trim()
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
}
const matchingUsers = computed(() => {
  const query = normalizeUsername(userSearch.value)
  return query ? users.value.filter(user => normalizeUsername(user.username).includes(query)) : users.value
})
const userPageCount = computed(() => Math.max(1, Math.ceil(matchingUsers.value.length / pageSize)))
const pageUsers = computed(() => matchingUsers.value.slice((userPage.value - 1) * pageSize, userPage.value * pageSize))
watch(userPageCount, count => { userPage.value = Math.min(userPage.value, count) })
watch(userSearch, () => { userPage.value = 1 })
watch([userPage, userSearch], () => { if (userScroll.value) userScroll.value.scrollTop = 0 })
const selectedUserId = ref(null), rolesBusy = ref(false)
const selectedUser = computed(() => users.value.find(user => user.userId === selectedUserId.value) ?? null)
function showRoles(user) {
  if (!controlsLocked.value && !rolesBusy.value) selectedUserId.value = user.userId
}
const loading = ref(true), saving = ref(false), error = ref(''), message = ref('')
const controlsLocked = computed(() => editing.value !== null || saving.value)
const usernameInput = ref(null)
let editTrigger = null
const form = reactive({ username: '', password: '', confirm: '', isActive: true })
function reset() { editing.value = null; Object.assign(form, { username: '', password: '', confirm: '', isActive: true }) }
function startNew() {
  if (!controlsLocked.value) reset()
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
async function edit(user, event) {
  if (controlsLocked.value || loading.value || rolesBusy.value) return
  editTrigger = event.currentTarget
  editing.value = user.userId
  Object.assign(form, { username: user.username, password: '', confirm: '', isActive: user.isActive })
  error.value = message.value = ''
  await nextTick()
  usernameInput.value?.focus({ preventScroll: true })
}
async function read(response) {
  const data = await response.json()
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'اطلاعات واردشده معتبر نیست.')
  return data
}
async function load() { users.value = await read(await apiFetch('/api/admin/users')) }
onMounted(async () => {
  try { actor.value = await read(await apiFetch('/api/auth/me')); await load() }
  catch (exception) { error.value = exception.message } finally { loading.value = false }
})
async function save() {
  if (saving.value || loading.value || rolesBusy.value) return
  error.value = message.value = ''
  if (form.password !== form.confirm) { error.value = 'رمز عبور و تکرار آن یکسان نیست.'; return }
  saving.value = true
  try {
    const id = editing.value
    await read(await apiFetch('/api/admin/users' + (id ? '/' + id : ''), {
      method: id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: form.username.trim(), isActive: form.isActive, password: form.password || null })
    }))
    editTrigger = null
    if (id === actor.value.userId && form.password) { reset(); await router.replace('/login'); return }
    reset()
    message.value = id ? 'تغییرات کاربر ذخیره شد.' : 'کاربر جدید ساخته شد.'
    await load()
  } catch (exception) { error.value = exception.message } finally { saving.value = false }
}
</script>
<template>
  <main class="users-page" dir="rtl">
    <header><h1>مدیریت کاربران</h1><p>نقش‌های کاربران را مدیریت کنید یا حساب کاربری بسازید و ویرایش کنید.</p></header>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <p v-if="message" role="status" class="success">{{ message }}</p>
    <div class="users-layout">
      <form class="skin-panel" @submit.prevent="save">
        <h2>{{ editing ? 'ویرایش کاربر' : 'کاربر جدید' }}</h2>
        <fieldset :disabled="loading || saving">
          <label>نام کاربری<input ref="usernameInput" v-model="form.username" required maxlength="100" autocomplete="off" dir="auto" /></label>
          <label>{{ editing ? 'رمز جدید' : 'رمز عبور' }}<input v-model="form.password" type="password" :required="!editing" minlength="12" maxlength="256" autocomplete="new-password" /></label>
          <small>{{ editing ? 'برای حفظ رمز فعلی، این دو فیلد را خالی بگذارید.' : 'رمز باید حداقل ۱۲ نویسه باشد.' }}</small>
          <label>تکرار رمز<input v-model="form.confirm" type="password" :required="!!form.password" autocomplete="new-password" /></label>
          <label class="toggle"><input v-model="form.isActive" type="checkbox" :disabled="editing === actor?.userId" />حساب فعال</label>
          <p v-if="editing && form.password" class="hint">با تغییر رمز، ورود دوباره لازم می‌شود.</p>
          <div class="actions"><button data-action="create" class="primary" :disabled="saving || rolesBusy">{{ saving ? 'در حال ذخیره…' : editing ? 'ذخیره تغییرات' : 'ساخت کاربر' }}</button>
            <button v-if="editing" type="button" @click="cancelEdit">انصراف</button></div>
        </fieldset>
      </form>
      <section class="skin-panel user-list-panel" :inert="controlsLocked">
        <p v-if="loading">در حال بارگذاری…</p>
        <p v-else-if="!users.length">کاربری پیدا نشد.</p>
        <template v-else>
          <p class="user-list-tip">برای دیدن نقش‌ها روی نام کاربر کلیک کنید.</p>
          <div class="user-grid-search">
            <label for="user-grid-search">جست‌وجوی کاربران</label>
            <input id="user-grid-search" v-model="userSearch" type="search" dir="auto" placeholder="نام کاربری را وارد کنید…" />
          </div>
          <p v-if="!matchingUsers.length" class="user-list-tip" role="status">کاربری مطابق جست‌وجو پیدا نشد.</p>
          <div v-else ref="userScroll" class="user-grid-scroll" role="region" aria-label="گرید کاربران" tabindex="0">
            <article v-for="user in pageUsers" :key="user.userId" class="user-row"
              :class="{ selected: selectedUserId === user.userId }" @click="showRoles(user)">
              <div>
                <button type="button" class="user-name" dir="auto" aria-controls="user-role-detail"
                  :aria-pressed="selectedUserId === user.userId" :disabled="rolesBusy" @click.stop="showRoles(user)">{{ user.username }}</button>
                <small>{{ user.isAdmin ? 'مدیر سامانه' : 'کاربر' }} {{ user.userId === actor?.userId ? '· شما' : '' }}</small>
              </div>
              <span class="badge" :class="{ inactive: !user.isActive }">{{ user.isActive ? 'فعال' : 'غیرفعال' }}</span>
              <button data-action="edit" type="button" :disabled="controlsLocked || rolesBusy" @click.stop="edit(user, $event)">ویرایش</button>
            </article>
          </div>
          <nav v-if="userPageCount > 1" class="user-pagination" aria-label="صفحه‌بندی کاربران">
            <button type="button" :disabled="userPage <= 1" @click="userPage--">قبلی</button>
            <span aria-live="polite">صفحه {{ userPage.toLocaleString('fa-IR') }} از {{ userPageCount.toLocaleString('fa-IR') }}</span>
            <button type="button" :disabled="userPage >= userPageCount" @click="userPage++">بعدی</button>
          </nav>
        </template>
      </section>
      <UserRoleGrid :user="selectedUser" :inert="controlsLocked" @busy-change="rolesBusy = $event" />
    </div>
  </main>
</template>

<style scoped>
.users-layout > [inert] { opacity: .68; }
.user-list-panel { min-inline-size: 0; align-self: start; }
.user-grid-scroll { max-block-size: min(24rem, 38vh); overflow: auto; overscroll-behavior: contain; border: 1px solid var(--access-line); border-radius: 4px; }
.user-grid-search { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 10px; font-size: 13px; }
.user-list-panel .user-grid-search input { width: auto; min-inline-size: 0; min-height: 0; flex: 1 1 12rem; padding: 8px 10px; }
.user-list-tip { color: var(--access-muted); font-size: .875rem; margin-bottom: 12px; }
.users-page .user-row { cursor: pointer; padding: 10px; border-top: 0; }
.users-page .user-row + .user-row { border-top: 1px solid var(--access-line); }
.user-row > div { min-inline-size: 0; }
.user-pagination { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 8px; font-size: 13px; }
@media (width > 1050px) {
  /* The adjacent form sets the row height; only the user rows can shrink and scroll. */
  .user-list-panel { align-self: stretch; contain: size; min-block-size: 0; display: flex; flex-direction: column; }
  .user-list-panel > :not(.user-grid-scroll) { flex: 0 0 auto; }
  .user-grid-scroll { flex: 0 1 auto; min-block-size: 0; max-block-size: none; }
  .user-pagination { margin-block-start: auto; padding-block-start: 8px; }
}
.user-row:hover, .user-row.selected { background: var(--access-selection); }
.user-row.selected { box-shadow: inset -3px 0 var(--access-accent); }
.user-row .user-name { font-weight: 700; color: var(--access-accent); padding: 2px 0; border: 0; text-decoration: underline; text-underline-offset: .2em; overflow-wrap: anywhere; }
</style>

