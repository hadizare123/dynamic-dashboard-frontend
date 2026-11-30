<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { apiFetch } from '../api/authApi'
const router = useRouter()
const users = ref([]), actor = ref(null), editing = ref(null)
const loading = ref(true), saving = ref(false), error = ref(''), message = ref('')
const form = reactive({ username: '', password: '', confirm: '', isActive: true })
function reset() { editing.value = null; Object.assign(form, { username: '', password: '', confirm: '', isActive: true }) }
function edit(user) {
  editing.value = user.userId
  Object.assign(form, { username: user.username, password: '', confirm: '', isActive: user.isActive })
  error.value = message.value = ''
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
  if (saving.value) return
  error.value = message.value = ''
  if (form.password !== form.confirm) { error.value = 'رمز عبور و تکرار آن یکسان نیست.'; return }
  saving.value = true
  try {
    const id = editing.value
    await read(await apiFetch('/api/admin/users' + (id ? '/' + id : ''), {
      method: id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: form.username.trim(), isActive: form.isActive, password: form.password || null })
    }))
    if (id === actor.value.userId && form.password) { reset(); await router.replace('/login'); return }
    reset()
    message.value = id ? 'تغییرات کاربر ذخیره شد.' : 'کاربر جدید ساخته شد.'
    await load()
  } catch (exception) { error.value = exception.message } finally { saving.value = false }
}
</script>
<template>
  <main class="users-page" dir="rtl">
    <header><h1>مدیریت کاربران</h1><p>حساب جدید بسازید یا اطلاعات و رمز کاربران را تغییر دهید.</p></header>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <p v-if="message" role="status" class="success">{{ message }}</p>
    <div class="users-layout">
      <form @submit.prevent="save">
        <h2>{{ editing ? 'ویرایش کاربر' : 'کاربر جدید' }}</h2>
        <fieldset :disabled="loading || saving">
          <label>نام کاربری<input v-model="form.username" required maxlength="100" autocomplete="off" dir="auto" /></label>
          <label>{{ editing ? 'رمز جدید' : 'رمز عبور' }}<input v-model="form.password" type="password" :required="!editing" minlength="12" maxlength="256" autocomplete="new-password" /></label>
          <small>{{ editing ? 'برای حفظ رمز فعلی، این دو فیلد را خالی بگذارید.' : 'رمز باید حداقل ۱۲ نویسه باشد.' }}</small>
          <label>تکرار رمز<input v-model="form.confirm" type="password" :required="!!form.password" autocomplete="new-password" /></label>
          <label class="toggle"><input v-model="form.isActive" type="checkbox" :disabled="editing === actor?.userId" />حساب فعال</label>
          <p v-if="editing && form.password" class="hint">با تغییر رمز، ورود دوباره لازم می‌شود.</p>
          <div class="actions"><button class="primary" :disabled="saving">{{ saving ? 'در حال ذخیره…' : editing ? 'ذخیره تغییرات' : 'ساخت کاربر' }}</button>
            <button v-if="editing" type="button" @click="reset">انصراف</button></div>
        </fieldset>
      </form>
      <section>
        <div class="list-header"><h2>کاربران <span>{{ users.length }}</span></h2><button type="button" :disabled="saving || loading" @click="reset">＋ کاربر جدید</button></div>
        <p v-if="loading">در حال بارگذاری…</p>
        <article v-for="user in users" :key="user.userId">
          <div><strong dir="auto">{{ user.username }}</strong><small>{{ user.isAdmin ? 'مدیر سامانه' : 'کاربر' }} {{ user.userId === actor?.userId ? '· شما' : '' }}</small></div>
          <span class="badge" :class="{ inactive: !user.isActive }">{{ user.isActive ? 'فعال' : 'غیرفعال' }}</span>
          <button type="button" :disabled="saving" @click="edit(user)">ویرایش</button>
        </article>
      </section>
    </div>
  </main>
</template>
<style scoped>
.users-page { padding:32px; color:#e2e8f0 } h1 { font-size:24px; font-weight:700 } header p { color:#94a3b8; margin:10px 0 24px }
.users-layout { display:grid; grid-template-columns:minmax(260px,360px) minmax(0,1fr); gap:24px }
form,section { border:1px solid #454052; border-radius:18px; padding:24px; background:#24212d }
h2 { font-weight:700; margin-bottom:20px } fieldset,label { display:flex; flex-direction:column; gap:10px } fieldset { gap:16px }
input:not([type=checkbox]) { width:100%; border:1px solid #625970; border-radius:8px; padding:10px; background:#19171f; color:white }
input:focus-visible,button:focus-visible { outline:2px solid #60a5fa; outline-offset:2px }
small { display:block; color:#94a3b8; font-size:12px } button { border:1px solid #55516a; border-radius:8px; padding:8px 14px }
button:hover { background:#ffffff0a } button.primary { background:#2563eb; border-color:#3b82f6 } button:disabled { opacity:.5 }
.toggle,.actions { display:flex; flex-direction:row; gap:10px; align-items:center } article { display:flex; flex-wrap:wrap; align-items:center; gap:12px; padding:15px 0; border-top:1px solid #ffffff12 }
article>div { flex:1; overflow-wrap:anywhere } .badge { color:#6ee7b7; background:#10b98118; border-radius:20px; padding:3px 10px; font-size:12px }.inactive { color:#fda4af; background:#f43f5e18 }
.list-header { display:flex; justify-content:space-between; align-items:baseline; gap:12px }.error { color:#fda4af; margin-bottom:16px }.success { color:#6ee7b7; margin-bottom:16px }.hint { color:#fcd34d; font-size:12px }
@media(max-width:900px) { .users-layout { grid-template-columns:1fr }.users-page { padding:16px } }
</style>
