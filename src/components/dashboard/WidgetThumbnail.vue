<script setup>
import { computed } from 'vue'
const props = defineProps({ widget: Object })
const kind = computed(() => props.widget?.widgetType || 'TABLE')
const labels = { KPI:'کارت آماری', CHART_BAR:'نمودار میله‌ای', CHART_LINE:'نمودار خطی', CHART_PIE:'نمودار حلقه‌ای' }
</script>
<template>
  <div class="thumbnail">
    <svg viewBox="0 0 200 72" role="img" :aria-label="'نمای شماتیک ' + (labels[kind] || 'جدول')" preserveAspectRatio="xMidYMid meet">
      <template v-if="kind === 'KPI'">
        <rect x="14" y="14" width="172" height="44" rx="8" fill="var(--thumb-kpi-bg)"/>
        <text x="100" y="44" text-anchor="middle" fill="var(--thumb-kpi-text)" font-size="26">۱۲٬۳۴۵</text>
      </template>
      <template v-else-if="kind === 'CHART_PIE'">
        <circle cx="100" cy="36" r="24" fill="none" stroke="#a78bfa" stroke-width="12"/>
        <circle cx="100" cy="36" r="24" fill="none" stroke="#38bdf8" stroke-width="12" stroke-dasharray="85 151" transform="rotate(-90 100 36)"/>
      </template>
      <template v-else-if="kind === 'CHART_LINE'">
        <path d="M15 56 50 39 85 45 125 18 155 27 185 10" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linejoin="round"/>
      </template>
      <template v-else-if="kind === 'CHART_BAR'">
        <rect v-for="(height,i) in [23,42,30,52,37]" :key="i" :x="22+i*33" :y="62-height" width="22" :height="height" rx="3" :fill="i%2 ? '#a78bfa' : '#38bdf8'"/>
      </template>
      <template v-else>
        <rect x="12" y="8" width="176" height="14" rx="3" fill="#818cf8"/>
        <path v-for="y in [34,47,60]" :key="y" :d="'M12 '+y+'H188'" stroke="#64748b" stroke-width="5" stroke-dasharray="48 12"/>
      </template>
    </svg>
    <span>{{ labels[kind] || 'جدول' }} · پیش‌نمایش نمونه</span>
  </div>
</template>
<style scoped>
.thumbnail {
  --thumb-kpi-bg: #34d39918;
  --thumb-kpi-text: #6ee7b7;
  min-height:0; color:#b5c2d4; text-align:center; pointer-events:none
}
:root[data-theme="light"] .thumbnail {
  --thumb-kpi-bg: #d9f3e7;
  --thumb-kpi-text: var(--ui-good, #065f46);
  color:var(--ui-muted, #475569)
}
svg { display:block; width:100%; height:70px }
span { font-size:.75rem; line-height:1.5; overflow-wrap:anywhere }
</style>
