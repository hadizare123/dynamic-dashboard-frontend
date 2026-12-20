<script setup>
import { canOpen } from '../../../api/authApi'
import { computed, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { archiveHome, useArchiveMenu } from '../archiveNavigation'

const route = useRoute()
const router = useRouter()
const collapsed = ref(window.matchMedia('(max-width: 767px)').matches)
const navigationError = ref(false)
const stopErrors = router.onError((_error, to) => {
  if (to.meta.systemCode === 'archive') navigationError.value = true
})
const stopAfter = router.afterEach((_to, _from, failure) => {
  if (!failure) navigationError.value = false
})
onUnmounted(() => { stopErrors(); stopAfter() })

const menu = useArchiveMenu()
// Keep sidebar links direct and visible; drill-down is only for the home cards.
const formLinks = items => items.flatMap(item => item.kind === 'group' ? formLinks(item.children) : [item])
const links = computed(() => [
  { kind: 'form', key: 'systems', to: canOpen('portal') ? '/systems' : '/access', label: 'انتخاب سامانه', icon: '▦' },
  { kind: 'form', key: 'archive-home', to: archiveHome, label: 'خانهٔ بایگانی', icon: '⌂' },
  ...formLinks(menu.value),
])
</script>
<template>
  <div dir="rtl" :class="collapsed ? 'pr-16 md:pr-20' : 'pr-64'">
    <aside class="fixed inset-y-0 right-0 z-40 overflow-y-auto border-l border-white/10 bg-[#211e28] text-slate-100 shadow-xl" :class="collapsed ? 'w-16 p-2 md:w-20' : 'w-64 p-5'">
      <header class="flex items-center justify-between gap-2 border-b border-white/10 pb-4">
        <strong v-if="!collapsed">بایگانی اسناد</strong>
        <button type="button" aria-controls="archive-nav" :aria-expanded="!collapsed" :aria-label="collapsed ? 'باز کردن منو' : 'جمع کردن منو'" class="mx-auto rounded-lg bg-white/5 px-3 py-2" @click="collapsed = !collapsed">{{ collapsed ? '☰' : '×' }}</button>
      </header>
      <nav id="archive-nav" aria-label="منوی بایگانی" class="mt-5 grid gap-2">
        <RouterLink v-for="link in links" :key="link.key" :to="link.to" :title="link.label" :aria-label="link.label"
          exact-active-class="bg-blue-500/15 text-blue-300"
          class="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-white/5 focus-visible:outline focus-visible:outline-blue-300"
          :class="{ 'justify-center': collapsed }">
          <span aria-hidden="true">{{ link.icon || '▤' }}</span><span v-if="!collapsed">{{ link.label }}</span>
        </RouterLink>
      </nav>
    </aside>
    <div class="min-w-0">
      <p v-if="route.query.categoryDenied === '1'" role="alert" class="bg-amber-900/30 px-4 py-3 text-amber-200">نقش‌های شما مجوز ورود به تعریف دسته‌بندی را ندارند.</p>
      <p v-if="navigationError" role="alert" class="bg-rose-900/30 px-4 py-3 text-rose-200">بارگذاری فرم ممکن نشد. صفحه را تازه کنید؛ اگر خطا تکرار شد، پیام Console مرورگر را بررسی کنید.</p>
      <RouterView />
    </div>
  </div>
</template>
