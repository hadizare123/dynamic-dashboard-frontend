<script setup>
import { computed, ref } from 'vue'
import { canOpen } from '../../../api/authApi'

const collapsed = ref(window.matchMedia('(max-width: 767px)').matches)
const links = computed(() => [
  { to: canOpen('portal') ? '/systems' : '/access', label: 'انتخاب سامانه', icon: '▦' },
  { to: { name: 'portal-personnel' }, label: 'خانهٔ پرسنلی', icon: '⌂' },
  ...(canOpen('portal.personnel.information') ? [{ to: { name: 'personnel-information' }, label: 'اطلاعات پرسنلی', icon: '▤' }] : []),
  ...(canOpen('portal.personnel.last_command') ? [{ to: { name: 'personnel-last-command' }, label: 'نمایش اطلاعات پرسنلی', icon: '▥' }] : []),
])
function collapseOnSmallScreen() {
  if (window.matchMedia('(max-width: 767px)').matches) collapsed.value = true
}
</script>

<template>
  <div dir="rtl" :class="collapsed ? 'pr-16 md:pr-20' : 'pr-64'">
    <aside class="fixed inset-y-0 right-0 z-40 overflow-y-auto border-l border-white/10 bg-[#211e28] text-slate-100 shadow-xl" :class="collapsed ? 'w-16 p-2 md:w-20' : 'w-64 p-5'">
      <header class="flex items-center justify-between gap-2 border-b border-white/10 pb-4">
        <strong v-if="!collapsed">سامانه پرسنلی</strong>
        <button type="button" aria-controls="personnel-nav" :aria-expanded="!collapsed" :aria-label="collapsed ? 'باز کردن منو' : 'جمع کردن منو'" class="mx-auto rounded-lg bg-white/5 px-3 py-2" @click="collapsed = !collapsed">{{ collapsed ? '☰' : '×' }}</button>
      </header>
      <nav id="personnel-nav" aria-label="منوی پرسنلی" class="mt-5 grid gap-2">
        <RouterLink v-for="link in links" :key="link.label" :to="link.to" :title="link.label" :aria-label="link.label"
          exact-active-class="bg-blue-500/15 text-blue-300" class="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-white/5 focus-visible:outline focus-visible:outline-blue-300"
          :class="{ 'justify-center': collapsed }" @click="collapseOnSmallScreen">
          <span aria-hidden="true">{{ link.icon }}</span><span v-if="!collapsed">{{ link.label }}</span>
        </RouterLink>
      </nav>
    </aside>
    <div class="min-w-0"><RouterView /></div>
  </div>
</template>
