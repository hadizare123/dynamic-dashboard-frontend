<script setup>
import { onMounted, reactive, ref } from 'vue'
import { adminRequest } from '../api/accessAdminApi'

const roles = ref([]), editing = ref(null)
const loading = ref(true), loaded = ref(false), saving = ref(false), error = ref(''), message = ref('')
const emptyForm = () => ({ code: '', title: '', description: '' })
const form = reactive(emptyForm())

function reset() {
  editing.value = null
  Object.assign(form, emptyForm())
}

function edit(role) {
  editing.value = role.roleId
  Object.assign(form, { code: role.code, title: role.title, description: role.description })
  error.value = message.value = ''
}

async function load() {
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
  if (loading.value || !loaded.value || saving.value) return
  saving.value = true
  error.value = message.value = ''
  try {
    const id = editing.value
    const updated = await adminRequest(id === null ? '/roles' : `/roles/${id}`, id === null ? 'POST' : 'PUT', { ...form })
    roles.value = [...roles.value.filter(role => role.roleId !== updated.roleId), updated]
      .sort((first, second) => first.title.localeCompare(second.title, 'fa') || first.roleId - second.roleId)
    reset()
    message.value = id === null ? 'نقش جدید ثبت شد.' : 'تغییرات نقش ذخیره شد.'
  } catch (e) {
    error.value = e.message
  } finally {
    saving.value = false
  }
}

async function remove(role) {
  if (saving.value || loading.value || !window.confirm(`نقش «${role.title}» حذف شود؟`)) return
  saving.value = true
  error.value = message.value = ''
  try {
    await adminRequest(`/roles/${role.roleId}`, 'DELETE')
    roles.value = roles.value.filter(item => item.roleId !== role.roleId)
    if (editing.value === role.roleId) reset()
    message.value = 'نقش حذف شد.'
  } catch (e) {
    error.value = e.message
  } finally {
    saving.value = false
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
        <fieldset :disabled="loading || !loaded || saving">
          <label>عنوان نقش<input v-model.trim="form.title" required maxlength="120" dir="auto" /></label>
          <label>کد نقش<input v-model.trim="form.code" required maxlength="64" pattern="[a-z][a-z0-9_\-]{0,63}" dir="ltr" placeholder="report_viewer" aria-describedby="role-code-hint" /></label>
          <small id="role-code-hint">با حرف کوچک انگلیسی شروع شود. حروف کوچک انگلیسی، رقم، خط تیره و زیرخط مجازند.</small>
          <label>توضیحات (اختیاری)<textarea v-model.trim="form.description" maxlength="500" rows="3" dir="auto" /></label>
          <div class="actions">
            <button class="primary">{{ saving ? 'در حال ذخیره…' : editing === null ? 'ثبت نقش' : 'ذخیره تغییرات' }}</button>
            <button v-if="editing !== null" type="button" @click="reset">انصراف</button>
          </div>
        </fieldset>
      </form>
      <section class="skin-panel">
        <div class="list-header"><h2>نقش‌ها ({{ roles.length }})</h2><button type="button" :disabled="loading || saving" @click="load">بازخوانی</button></div>
        <p v-if="loading" role="status">در حال بارگذاری…</p>
        <p v-else-if="loaded && !roles.length">هنوز نقشی ثبت نشده است.</p>
        <article v-for="role in roles" :key="role.roleId">
          <div><strong dir="auto">{{ role.title }}</strong><small><bdi dir="ltr">{{ role.code }}</bdi></small><p v-if="role.description" class="description" dir="auto">{{ role.description }}</p></div>
          <button type="button" :disabled="loading || saving" @click="edit(role)">ویرایش</button>
          <button type="button" class="danger" :disabled="loading || saving" @click="remove(role)">حذف</button>
        </article>
      </section>
    </div>
  </main>
</template>

