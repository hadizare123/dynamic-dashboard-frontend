<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { logout, sessionUser } from '../api/authApi'
const router = useRouter()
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
  <main class="portal min-h-screen px-5 py-8 text-slate-100 sm:px-10" dir="rtl">
    <div class="mx-auto max-w-6xl">
      <header class="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div class="flex items-center gap-3"><span class="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-500/20 text-2xl text-indigo-300" aria-hidden="true">▦</span><span class="text-lg font-bold">درگاه سامانه‌ها</span></div>
        <div class="flex items-center gap-4 text-sm"><span class="text-slate-400">{{ sessionUser?.username }}</span><button type="button" :disabled="busy" @click="signOut" class="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-2 text-rose-200 hover:bg-rose-500/20 disabled:opacity-50">{{ busy ? 'در حال خروج…' : 'خروج از حساب' }}</button></div>
      </header>
      <p v-if="error" role="alert" class="mt-4 text-rose-300">{{ error }}</p>
      <section class="py-16 sm:py-24">
        <p class="mb-3 text-sm text-indigo-300">فضای کاری شما</p>
        <h1 class="text-3xl font-black sm:text-4xl">به کدام سامانه می‌روید؟</h1>
        <p class="mt-4 leading-7 text-slate-400">برای شروع، سامانهٔ موردنظر را انتخاب کنید.</p>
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
  </main>
</template>

<style scoped>
.portal { background: radial-gradient(ellipse at top right, #30284b80, transparent 65%), #17151c; }
.system-card { transition: border-color .2s, background-color .2s; }
.system-card:hover { background-color: #ffffff08; }
</style>
