<script setup>
import ThemeSettings from '../components/ThemeSettings.vue'
import './accessSettings.css'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { canManage, canOpen, logout, sessionUser } from '../api/authApi'
const router = useRouter()
const route = useRoute()
const isChartRoute = computed(() => route.name === 'portal-organization-chart')
const canDashboard = computed(() => canOpen('dashboard.view'))
const canArchive = computed(() => sessionUser.value?.allowedSystems?.includes('archive'))
const menuCollapsed = ref(window.matchMedia('(max-width: 767px)').matches)
const settingsOpen = ref(false)
const previews = [
  { name: 'portal-personnel', title: 'پرسنلی', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.2a4 4 0 0 1 0 7.6M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z', description: 'نمای کلی اطلاعات کارکنان و پروفایل‌های پرسنلی.', tone: 'personnel' },
  { name: 'organization-home', title: 'چارت سازمانی', icon: 'M9 2h6v5H9zM2 17h6v5H2zm14 0h6v5h-6zM12 7v5m-7 5v-5h14v5', description: 'نمای کلی ساختار واحدها و ارتباط آن‌ها در سازمان.', tone: 'organization' },
  { name: 'portal-evaluation', title: 'ارزشیابی', icon: 'M8 4H5a1 1 0 0 0-1 1v15h16V5a1 1 0 0 0-1-1h-3M9 3h6v4H9zm-1 10 3 3 5-5', description: 'نمای نمونهٔ شاخص‌ها و جمع‌بندی ارزشیابی عملکرد.', tone: 'evaluation' },
]
const visiblePreviews = computed(() => previews.filter(({ name }) => canOpen({
  'portal-personnel': 'portal.personnel',
  'organization-home': 'portal.organization_chart',
  'portal-evaluation': 'portal.evaluation',
}[name])))
const settingsLinks = computed(() => [
  { name: 'portal-users', label: 'مدیریت کاربران', code: 'users' },
  { name: 'portal-roles', label: 'تعریف نقش', code: 'roles' },
  { name: 'portal-permissions', label: 'مجوزهای نقش‌ها', code: 'permissions' },
  { name: 'portal-record-groups', label: 'گروه رکوردها', code: 'record_groups' },
].filter(({ code }) => canManage(`portal.settings.${code}`)))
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
  <div class="portal flex min-h-screen text-slate-100" :class="{ 'portal--chart': isChartRoute }" dir="rtl">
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
        <RouterLink v-if="canDashboard" to="/main" class="menu-link" title="سامانه داشبورد" aria-label="سامانه داشبورد">
          <span aria-hidden="true">▤</span><span v-if="!menuCollapsed">سامانه داشبورد</span>
        </RouterLink>
        <RouterLink v-if="canArchive" to="/documents" class="menu-link" title="بایگانی اسناد" aria-label="بایگانی اسناد">
          <span aria-hidden="true">▱</span><span v-if="!menuCollapsed">بایگانی اسناد</span>
        </RouterLink>
        <RouterLink v-if="canOpen('portal.base_information')" :to="{ name: 'base-information' }" class="menu-link" exact-active-class="active" title="اطلاعات پایه" aria-label="اطلاعات پایه">
          <span aria-hidden="true">▤</span><span v-if="!menuCollapsed">اطلاعات پایه</span>
        </RouterLink>
        <RouterLink v-for="preview in visiblePreviews" :key="preview.name" :to="{ name: preview.name }" class="menu-link" exact-active-class="active" :title="preview.title" :aria-label="preview.title">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0" aria-hidden="true"><path :d="preview.icon" /></svg>
          <span v-if="!menuCollapsed">{{ preview.title }}</span>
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
        <div v-if="settingsLinks.length" class="settings-links">
          <RouterLink v-for="link in settingsLinks" :key="link.name" :to="{ name: link.name }" class="menu-link" exact-active-class="active">{{ link.label }}</RouterLink>
        </div>
        <ThemeSettings />
      </div>
    </aside>
    <div class="min-w-0" :class="isChartRoute ? 'chart-content' : 'mx-auto w-full max-w-6xl px-5 py-8 sm:px-10'">
      <header class="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div class="flex items-center gap-3"><span class="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-500/20 text-2xl text-indigo-300" aria-hidden="true">▦</span><span class="portal-title text-lg font-bold">درگاه سامانه‌ها</span></div>
        <div class="flex items-center gap-4 text-sm"><span class="text-slate-400">{{ sessionUser?.username }}</span><button type="button" :disabled="busy" @click="signOut" class="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-2 text-rose-200 hover:bg-rose-500/20 disabled:opacity-50">{{ busy ? 'در حال خروج…' : 'خروج از حساب' }}</button></div>
      </header>
      <p v-if="error" role="alert" class="mt-4 text-rose-300">{{ error }}</p>
      <RouterView v-if="route.meta.portalSettings || route.meta.portalPreview || route.meta.portalBaseInformation" />
      <section v-else class="selection-page py-8 sm:py-10">
        <p v-if="route.query.denied === '1'" role="alert" class="text-amber-300">نقش‌های شما مجوز ورود به سامانهٔ درخواستی را ندارند.</p>
        <p v-if="!canDashboard && !canArchive" class="mt-4 text-slate-300">برای حساب شما دسترسی به داشبورد و بایگانی تعریف نشده است.</p>
        <div class="system-grid">
          <router-link v-if="canDashboard" to="/main" class="system-card border border-blue-400/20 bg-blue-400/5 hover:border-blue-400/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400">
            <div class="system-card-top"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="text-blue-300" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 16v-4m5 4V7m5 9v-6"/></svg><span class="rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">فعال</span></div>
            <h2>سامانه داشبورد</h2>
            <p>مشاهدهٔ گزارش‌ها، نمودارها و شاخص‌ها و مدیریت داشبوردهای سازمان.</p>
            <span class="system-card-link text-blue-300"><span>ورود به داشبورد</span><span aria-hidden="true">←</span></span>
          </router-link>
          <router-link v-if="canArchive" to="/documents" class="system-card border border-violet-400/20 bg-violet-400/5 hover:border-violet-400/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400">
            <div class="system-card-top"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="text-violet-300" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8m-8 4h5"/></svg><span class="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-200">در حال توسعه</span></div>
            <h2>سامانه بایگانی اسناد</h2>
            <p>مرور اسناد، جست‌وجوی اسناد و مشاهدهٔ تصاویر و فایل‌های PDF.</p>
            <span class="system-card-link text-violet-300"><span>ورود به بایگانی اسناد</span><span aria-hidden="true">←</span></span>
          </router-link>
          <RouterLink v-for="preview in visiblePreviews" :key="preview.name" :to="{ name: preview.name }"
            :class="`preview-card--${preview.tone}`" class="system-card preview-card border">
            <div class="system-card-top">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="preview.icon" /></svg>
              <span class="preview-badge rounded-full px-3 py-1 text-xs">نمایشی</span>
            </div>
            <h2>{{ preview.title }}</h2>
            <p>{{ preview.description }}</p>
            <span class="system-card-link"><span>مشاهدهٔ نمای کلی</span><span aria-hidden="true">←</span></span>
          </RouterLink>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.portal--chart { display: flex; height: 100vh; height: 100dvh; min-height: 0; }
.chart-content { flex: 1 1 0%; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.chart-content > header { flex: none; padding: .75rem clamp(.625rem, 1.6vw, 1.5rem); }
.chart-content > [role='alert'] { flex: none; margin-inline: 1rem; }
.portal-title { color: #8796b0; }
.selection-page { container: system-selection / inline-size; }
.system-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: .9rem; margin-top: 1.4rem; }
@container system-selection (min-width: 28rem) { .system-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@container system-selection (min-width: 42rem) { .system-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.system-card { display: flex; flex-direction: column; min-width: 0; gap: .48rem; padding: clamp(.85rem, 2vw, 1.15rem); border-radius: 1.15rem; transition: border-color .2s, background-color .2s; }
.system-card-top, .system-card-link { display: flex; align-items: center; justify-content: space-between; gap: .4rem; }
.system-card-top svg { width: 1.8rem; height: 1.8rem; flex: none; }
.system-card h2 { font-weight: 700; font-size: 1.04rem; line-height: 1.55; }
.system-card p { color: #9eacc2; font-size: .83rem; line-height: 1.65; }
.system-card-link { margin-top: auto; padding-top: .32rem; font-size: .82rem; }
.system-card:hover { background-color: #ffffff08; }
.preview-card--personnel { --preview-accent: #6ee7b7; }
.preview-card--organization { --preview-accent: #fcd34d; }
.preview-card--evaluation { --preview-accent: #f9a8d4; }
.preview-card { color: var(--preview-accent); border-color: color-mix(in srgb, var(--preview-accent) 25%, transparent); background: color-mix(in srgb, var(--preview-accent) 5%, transparent); }
.preview-card h2 { color: #f1f5f9; }
.preview-card:hover, .preview-card:focus-visible { border-color: var(--preview-accent); }
.preview-badge { background: color-mix(in srgb, var(--preview-accent) 12%, transparent); }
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
