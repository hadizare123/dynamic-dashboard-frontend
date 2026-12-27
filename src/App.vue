<script setup>
import AppSidebar from "./components/AppSidebar.vue"
</script>

<template>
  <div class="app-shell flex min-h-screen bg-[#17151C] text-gray-100" :class="{ 'semantic-shell': $route.meta.semanticTheme === true, 'systems-shell': $route.meta.portal, 'archive-home-shell': ['archive-home', 'portal-personnel', 'personnel-information', 'personnel-last-command'].includes($route.name), 'personnel-information-shell': ['personnel-information', 'personnel-last-command'].includes($route.name) }" dir="rtl">
    <AppSidebar v-if="$route.name !== 'login' && !$route.meta.standalone" />
    <div class="h-dvh min-w-0 flex-1 overflow-y-auto">
      <router-view />
    </div>
  </div>
</template>
