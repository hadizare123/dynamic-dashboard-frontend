<script setup>
import { canOpen } from '../../../api/authApi'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
const route = useRoute()
const collapsed = ref(window.matchMedia('(max-width: 767px)').matches)
function windowSmall() {
  if (window.matchMedia('(max-width: 767px)').matches) collapsed.value = true
}
const links = computed(() => [
  { path: canOpen('portal') ? '/systems' : '/access', label: 'انتخاب سامانه', icon: '▦' },
  { to: { name: 'organization-home' }, label: 'خانهٔ چارت', icon: '⌂' },
  { to: { name: 'portal-organization-chart' }, label: 'ساختار سازمانی', icon: '⌘' },
  ...(canOpen('portal.organization_chart.periods') ? [{ to: { name: 'organization-periods' }, label: 'دوره‌های سازمانی', icon: '▣' }] : []),
])
</script>
<template>
  <div dir="rtl" :class="collapsed ? 'pr-16 md:pr-20' : 'pr-16 md:pr-64'">
    <aside class="fixed inset-y-0 right-0 z-40 overflow-y-auto border-l border-white/10 bg-[#211e28] text-slate-100 shadow-xl" :class="collapsed ? 'w-16 p-2 md:w-20' : 'w-64 p-5'">
      <header class="flex items-center justify-between gap-2 border-b border-white/10 pb-4">
        <strong v-if="!collapsed">چارت سازمانی</strong>
        <button type="button" aria-controls="organization-nav" :aria-expanded="!collapsed" :aria-label="collapsed ? 'باز کردن منو' : 'جمع کردن منو'" class="mx-auto rounded-lg bg-white/5 px-3 py-2" @click="collapsed = !collapsed">{{ collapsed ? '☰' : '×' }}</button>
      </header>
      <nav id="organization-nav" aria-label="منوی چارت سازمانی" class="mt-5 grid gap-2">
        <template v-for="link in links" :key="link.to?.name ?? link.path">
          <RouterLink :to="link.to ?? link.path" :title="link.label" :aria-label="link.label" exact-active-class="bg-blue-500/15 text-blue-300" class="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-white/5" :class="{ 'justify-center': collapsed }" @click="windowSmall()">
            <span aria-hidden="true">{{ link.icon }}</span><span v-if="!collapsed">{{ link.label }}</span>
          </RouterLink>
        </template>
      </nav>
    </aside>
    <div :class="route.name === 'portal-organization-chart' ? 'organization-chart-content' : ''">
      <RouterView />
    </div>
  </div>
</template>

<style scoped>
.organization-chart-content { display:flex; height:100vh; height:100dvh; min-width:0; min-height:0; }
</style>
