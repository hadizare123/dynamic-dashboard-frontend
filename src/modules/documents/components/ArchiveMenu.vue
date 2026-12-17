<script setup>
import { sessionUser } from '../../../api/authApi'
import { ref } from 'vue'
import { useRoute } from 'vue-router'
const route = useRoute()
const collapsed = ref(window.matchMedia('(max-width: 767px)').matches)
function windowSmall() {
  if (window.matchMedia('(max-width: 767px)').matches) collapsed.value = true
}
const links = [
  { path: '/systems', label: 'انتخاب سامانه', icon: '▦' },
  { to: { name: 'archive-home' }, label: 'خانهٔ بایگانی', icon: '⌂' },
  { to: { name: 'documents' }, label: 'پرونده‌های پرسنل', icon: '▤', permission: 'documents' },
  { path: '/documents/settings', label: 'تنظیمات بایگانی', icon: '⚙', permission: 'settings' },
  { path: '/documents/settings/categories', label: 'تعریف دسته‌بندی', icon: '▱', permission: 'categories' },
  { path: '/documents/convert-pdf', label: 'تبدیل به PDF', icon: '⇄', permission: 'convert_pdf' },
  { path: '/documents/pdf-pending', label: 'در انتظار تأیید', icon: '◷', permission: 'pdf_pending' }
]
</script>
<template>
  <div dir="rtl" :class="collapsed ? 'pr-16 md:pr-20' : 'pr-16 md:pr-64'">
    <aside class="fixed inset-y-0 right-0 z-40 overflow-y-auto border-l border-white/10 bg-[#211e28] text-slate-100 shadow-xl" :class="collapsed ? 'w-16 p-2 md:w-20' : 'w-64 p-5'">
      <header class="flex items-center justify-between gap-2 border-b border-white/10 pb-4">
        <strong v-if="!collapsed">بایگانی اسناد</strong>
        <button type="button" aria-controls="archive-nav" :aria-expanded="!collapsed" :aria-label="collapsed ? 'باز کردن منو' : 'جمع کردن منو'" class="mx-auto rounded-lg bg-white/5 px-3 py-2" @click="collapsed = !collapsed">{{ collapsed ? '☰' : '×' }}</button>
      </header>
      <nav id="archive-nav" aria-label="منوی بایگانی" class="mt-5 grid gap-2">
        <template v-for="link in links" :key="link.to?.name ?? link.path">
          <RouterLink v-if="!link.permission || sessionUser?.archiveAccess?.[link.permission]" :to="link.to ?? link.path" :title="link.label" :aria-label="link.label" exact-active-class="bg-blue-500/15 text-blue-300" class="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-white/5" :class="{ 'justify-center': collapsed }" @click="windowSmall()">
            <span aria-hidden="true">{{ link.icon }}</span><span v-if="!collapsed">{{ link.label }}</span>
          </RouterLink>
        </template>
      </nav>
    </aside>
    <p v-if="route.query.categoryDenied === '1'" role="alert" class="bg-amber-900/30 px-4 py-3 text-amber-200">نقش‌های شما مجوز ورود به تعریف دسته‌بندی را ندارند.</p>
    <RouterView />
  </div>
</template>
