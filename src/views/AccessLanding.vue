<script setup>
import { useRoute, useRouter } from 'vue-router'
import { canManage, canOpen, logout, sessionUser } from '../api/authApi'
import { ref } from 'vue'

const router = useRouter()
const route = useRoute()
const error = ref('')
async function signOut() {
  error.value = ''
  try {
    const response = await logout()
    if (!response.ok && response.status !== 401) throw new Error()
    sessionUser.value = null
    await router.replace({ name: 'login' })
  } catch { error.value = 'خروج انجام نشد. دوباره تلاش کنید.' }
}
</script>

<template>
  <main dir="rtl" class="mx-auto max-w-xl space-y-5 p-8 text-slate-100">
    <h1 class="text-xl font-bold">دسترسی سامانه‌ها</h1>
    <p v-if="route.query.denied === '1'" role="alert">نقش‌های شما مجوز ورود به صفحهٔ درخواستی را ندارند.</p>
    <nav class="flex flex-wrap gap-4 text-sky-300">
      <RouterLink v-if="canOpen('portal')" to="/systems">درگاه</RouterLink>
      <RouterLink v-if="canOpen('archive')" to="/documents">بایگانی</RouterLink>
      <RouterLink v-if="canOpen('dashboard.view')" to="/main">مشاهدهٔ داشبورد</RouterLink>
      <RouterLink v-if="canManage('dashboard.create')" to="/admin/dashboard-create">تعریف داشبورد</RouterLink>
      <RouterLink v-if="canManage('dashboard.design')" to="/admin/dashboard-design">طراحی داشبورد</RouterLink>
      <RouterLink v-if="canManage('dashboard.settings')" to="/dashboard/settings">تنظیمات داشبورد</RouterLink>
      <RouterLink v-if="canManage('dashboard.data_sources')" to="/admin/data-sources">منابع داده</RouterLink>
      <RouterLink v-if="canManage('dashboard.widgets')" to="/admin/widget-settings">تنظیمات ویجت</RouterLink>
    </nav>
    <button class="rounded border px-3 py-2" type="button" @click="signOut">خروج از حساب</button>
    <p v-if="error" role="alert">{{ error }}</p>
  </main>
</template>
