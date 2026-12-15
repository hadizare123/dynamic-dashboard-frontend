<script setup>
import ThemeSettings from '../components/ThemeSettings.vue'
import './accessSettings.css'
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { logout, sessionUser } from '../api/authApi'
const router = useRouter()
const route = useRoute()
const menuCollapsed = ref(window.matchMedia('(max-width: 767px)').matches)
const settingsOpen = ref(false)
const settingsLinks = [
  { name: 'portal-users', label: 'مدیریت کاربران' },
  { name: 'portal-roles', label: 'تعریف نقش' },
  { name: 'portal-user-roles', label: 'تخصیص نقش به کاربر' },
]
watch(() => route.name, () => {
  if (!route.meta.portalSettings) return
  settingsOpen.value = true
  if (window.matchMedia('(max-width: 767px)').matches) menuCollapsed.value = true
}, { immediate: true })
const busy = ref(false)
const error = ref('')
async function signOut() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const response = await logout()
    if (!response.ok && response.status !== 401) throw new Error()
    sessionUser.value = null
    await router.replace('/login')
  } catch { error.value = 'خروج انجام نشد؛ دوباره تلاش کنید.' }
  finally { busy.value = false }
}
</script>

<template>
  <div class="portal flex min-h-screen text-slate-100" dir="rtl">
    <aside class="systems-menu" :class="{ collapsed: menuCollapsed }" aria-label="منوی درگاه سامانه‌ها">
      <header class="menu-header">
        <strong v-if="!menuCollapsed" class="portal-title">درگاه سامانه‌ها</strong>
        <button type="button" class="menu-toggle" aria-controls="systems-nav" :aria-expanded="!menuCollapsed"
          :aria-label="menuCollapsed ? 'باز کردن منو' : 'جمع کردن منو'" @click="menuCollapsed = !menuCollapsed">
          {{ menuCollapsed ? '☰' : '×' }}
        </button>
      </header>
      <nav id="systems-nav" class="menu-nav">
        <RouterLink to="/systems" class="menu-link" exact-active-class="active" title="انتخاب سامانه" aria-label="انتخاب سامانه">
          <span aria-hidden="true">▦</span><span v-if="!menuCollapsed">انتخاب سامانه</span>
        </RouterLink>
        <RouterLink to="/main" class="menu-link" title="سامانه داشبورد" aria-label="سامانه داشبورد">
          <span aria-hidden="true">▤</span><span v-if="!menuCollapsed">سامانه داشبورد</span>
        </RouterLink>
        <RouterLink to="/documents" class="menu-link" title="بایگانی اسناد" aria-label="بایگانی اسناد">
          <span aria-hidden="true">▱</span><span v-if="!menuCollapsed">بایگانی اسناد</span>
        </RouterLink>
      </nav>
      <button type="button" class="menu-link menu-settings" aria-controls="systems-settings"
        :aria-expanded="!menuCollapsed && settingsOpen" title="تنظیمات"
        @click="menuCollapsed ? (menuCollapsed = false, settingsOpen = true) : settingsOpen = !settingsOpen">
        <span aria-hidden="true">⚙</span>
        <span v-if="!menuCollapsed">تنظیمات</span>
        <span v-if="!menuCollapsed" class="settings-arrow" aria-hidden="true">{{ settingsOpen ? '▲' : '▼' }}</span>
      </button>
      <div id="systems-settings" v-show="!menuCollapsed && settingsOpen">
        <div v-if="sessionUser?.isAdmin" class="settings-links">
          <RouterLink v-for="link in settingsLinks" :key="link.name" :to="{ name: link.name }" class="menu-link" exact-active-class="active">{{ link.label }}</RouterLink>
        </div>
        <ThemeSettings />
      </div>
    </aside>
    <div class="mx-auto min-w-0 w-full max-w-6xl px-5 py-8 sm:px-10">
      <header class="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div class="flex items-center gap-3"><span class="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-500/20 text-2xl text-indigo-300" aria-hidden="true">▦</span><span class="portal-title text-lg font-bold">درگاه سامانه‌ها</span></div>
        <div class="flex items-center gap-4 text-sm"><span class="text-slate-400">{{ sessionUser?.username }}</span><button type="button" :disabled="busy" @click="signOut" class="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-2 text-rose-200 hover:bg-rose-500/20 disabled:opacity-50">{{ busy ? 'در حال خروج…' : 'خروج از حساب' }}</button></div>
      </header>
      <p v-if="error" role="alert" class="mt-4 text-rose-300">{{ error }}</p>
      <RouterView v-if="route.meta.portalSettings" />
      <section v-else class="py-8 sm:py-16">
             <div class="mt-10 grid gap-6 md:grid-cols-2">
          <router-link to="/main" class="system-card group rounded-3xl border border-blue-400/20 bg-blue-400/5 p-8 hover:border-blue-400/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400">
            <div class="mb-8 flex items-center justify-between"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="h-12 w-12 text-blue-300" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 16v-4m5 4V7m5 9v-6"/></svg><span class="rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">فعال</span></div>
            <h2 class="text-2xl font-bold">سامانه داشبورد</h2>
            <p class="mt-3 leading-7 text-slate-400">مشاهدهٔ گزارش‌ها، نمودارها و شاخص‌ها و مدیریت داشبوردهای سازمان.</p>
            <span class="mt-10 flex items-center justify-between text-blue-300"><span>ورود به داشبورد</span><span aria-hidden="true">←</span></span>
          </router-link>
          <router-link to="/documents" class="system-card group rounded-3xl border border-violet-400/20 bg-violet-400/5 p-8 hover:border-violet-400/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400">
            <div class="mb-8 flex items-center justify-between"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="h-12 w-12 text-violet-300" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8m-8 4h5"/></svg><span class="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-200">در حال توسعه</span></div>
            <h2 class="text-2xl font-bold">سامانه بایگانی اسناد</h2>
            <p class="mt-3 leading-7 text-slate-400">مرور درختی پروندهٔ پرسنل، جستجوی اسناد و مشاهدهٔ تصاویر و فایل‌های PDF.</p>
            <span class="mt-10 flex items-center justify-between text-violet-300"><span>ورود به بایگانی اسناد</span><span aria-hidden="true">←</span></span>
          </router-link>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.portal-title { color: #8796b0; }
.system-card { transition: border-color .2s, background-color .2s; }
.system-card:hover { background-color: #ffffff08; }
.systems-menu { position: sticky; top: 0; flex: none; width: 16rem; height: 100dvh; overflow-y: auto; padding: 1.25rem; border-left: 1px solid #ffffff1a; background: #211e28; color: #f1f5f9; box-shadow: 0 12px 30px #0003; }
.systems-menu.collapsed { width: 5rem; padding: .75rem; }
.menu-header { display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding-bottom: 1rem; border-bottom: 1px solid #ffffff1a; }
.menu-toggle { min-width: 2.5rem; padding: .5rem; border-radius: .5rem; background: #ffffff0d; }
.collapsed .menu-toggle { margin: auto; }
.menu-nav { display: grid; gap: .5rem; margin-top: 1.25rem; }
.menu-link { display: flex; align-items: center; gap: .75rem; padding: .75rem; border-radius: .75rem; color: #d1d5db; }
.menu-link:hover { background: #ffffff0d; }
.menu-link.active { background: #3b82f626; color: #93c5fd; }
.collapsed .menu-link { justify-content: center; }
.menu-settings { width: 100%; margin-top: 1rem; }
.settings-arrow { margin-right: auto; font-size: .65rem; }
.settings-links { display: grid; gap: .25rem; margin: .5rem .75rem .75rem 0; padding-right: .5rem; border-right: 1px solid #ffffff1a; font-size: .875rem; }
@media (max-width: 767px) { .systems-menu.collapsed { width: 4rem; padding: .5rem; } }
</style>
