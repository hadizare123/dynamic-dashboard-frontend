<script setup>
import { onMounted, ref } from 'vue'
import { adminRequest } from '../api/accessAdminApi'

const users = ref([]), roles = ref([]), assignments = ref([])
const userId = ref(null), roleId = ref(null)
const loading = ref(true), loaded = ref(false), saving = ref(false), error = ref(''), message = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [nextUsers, nextRoles, nextAssignments] = await Promise.all([
      adminRequest('/users'), adminRequest('/roles'), adminRequest('/user-roles'),
    ])
    users.value = nextUsers
    roles.value = nextRoles
    assignments.value = nextAssignments
    if (!nextUsers.some(user => user.userId === userId.value)) userId.value = null
    if (!nextRoles.some(role => role.roleId === roleId.value)) roleId.value = null
    loaded.value = true
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

async function assign() {
  if (loading.value || !loaded.value || saving.value || userId.value === null || roleId.value === null) return
  saving.value = true
  error.value = message.value = ''
  try {
    const created = await adminRequest('/user-roles', 'POST', { userId: userId.value, roleId: roleId.value })
    assignments.value = [...assignments.value, created]
      .sort((first, second) => first.username.localeCompare(second.username, 'fa') || first.roleTitle.localeCompare(second.roleTitle, 'fa'))
    roleId.value = null
    message.value = 'نقش به کاربر تخصیص داده شد.'
  } catch (e) {
    error.value = e.message
  } finally {
    saving.value = false
  }
}

async function remove(entry) {
  if (loading.value || saving.value || !window.confirm(`نقش «${entry.roleTitle}» از کاربر «${entry.username}» برداشته شود؟`)) return
  saving.value = true
  error.value = message.value = ''
  try {
    await adminRequest(`/user-roles/${entry.userId}/${entry.roleId}`, 'DELETE')
    assignments.value = assignments.value.filter(item => item.userId !== entry.userId || item.roleId !== entry.roleId)
    message.value = 'تخصیص نقش برداشته شد.'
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
    <header><h1>تخصیص نقش به کاربر</h1><p>برای هر کاربر می‌توانید چند نقش ثبت کنید. تخصیص نقش، وضعیت مدیر بودن حساب یا مجوزهای فعلی را تغییر نمی‌دهد.</p></header>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" class="success" role="status">{{ message }}</p>
    <div class="users-layout">
      <form class="skin-panel" @submit.prevent="assign">
        <h2>تخصیص جدید</h2>
        <p v-if="loaded && !roles.length" class="hint">ابتدا در <RouterLink :to="{ name: 'portal-roles' }" class="underline">تعریف نقش</RouterLink> یک نقش ثبت کنید.</p>
        <p v-if="loaded && !users.length" class="hint">ابتدا در <RouterLink :to="{ name: 'portal-users' }" class="underline">مدیریت کاربران</RouterLink> کاربر بسازید.</p>
        <fieldset :disabled="loading || !loaded || saving || !users.length || !roles.length">
          <label>کاربر
            <select v-model="userId" required>
              <option :value="null" disabled>انتخاب کاربر</option>
              <option v-for="user in users" :key="user.userId" :value="user.userId">{{ user.username }}{{ user.isActive ? '' : ' — غیرفعال' }}</option>
            </select>
          </label>
          <label>نقش
            <select v-model="roleId" required>
              <option :value="null" disabled>انتخاب نقش</option>
              <option v-for="role in roles" :key="role.roleId" :value="role.roleId">{{ role.title }} — {{ role.code }}</option>
            </select>
          </label>
          <div class="actions"><button data-action="create" class="primary" :disabled="userId === null || roleId === null">{{ saving ? 'در حال ثبت…' : 'ثبت تخصیص' }}</button></div>
        </fieldset>
      </form>
      <section class="skin-panel">
        <div class="list-header"><h2>تخصیص‌ها ({{ assignments.length }})</h2><button type="button" :disabled="loading || saving" @click="load">بازخوانی</button></div>
        <p v-if="loading" role="status">در حال بارگذاری…</p>
        <p v-else-if="loaded && !assignments.length">هنوز نقشی به کاربری تخصیص داده نشده است.</p>
        <article v-for="entry in assignments" :key="`${entry.userId}:${entry.roleId}`">
          <div><strong dir="auto">{{ entry.username }}</strong><small>{{ entry.roleTitle }} — <bdi dir="ltr">{{ entry.roleCode }}</bdi></small></div>
          <span v-if="!entry.isActive" class="badge inactive">حساب غیرفعال</span>
          <button data-action="delete" type="button" class="danger" :disabled="loading || saving" @click="remove(entry)">حذف</button>
        </article>
      </section>
    </div>
  </main>
</template>

