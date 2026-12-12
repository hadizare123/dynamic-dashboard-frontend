<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import QueryBuilder from '../components/dashboard/QueryBuilder.vue'

const route = useRoute()
const emit = defineEmits(['apply-sql'])
const sourceId = computed(() => Number(route.params.sourceId))
const validSource = computed(() => Number.isSafeInteger(sourceId.value) && sourceId.value > 0)
</script>

<template>
  <main dir="rtl" class="canvas-page">
    <header>
      <h1>بوم اتصال جدول‌ها</h1>
      <RouterLink :to="{ name: 'dashboard-settings' }" class="back" replace>
        بازگشت به فرم کوئری
      </RouterLink>
    </header>
    <div class="content">
      <QueryBuilder v-if="validSource" :key="sourceId" :source-id="sourceId" @apply-sql="sql => emit('apply-sql', { sourceId, sql })" />
      <p v-else role="alert">شناسهٔ منبع داده معتبر نیست.</p>
    </div>
  </main>
</template>

<style scoped>
.canvas-page { height: 100dvh; display: flex; flex-direction: column; color: #f5efff; background: #17141e; }
header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: .5rem 1rem; padding: .75rem clamp(.75rem, 2vw, 2rem); border-bottom: 1px solid #473d59; background: #201d2a; }
h1 { font-size: 1.15rem; font-weight: 700; }
.back { padding: .35rem .65rem; border: 1px solid #685481; border-radius: 8px; background: #332944; }
.back:hover { background: #473662; }
.back:focus-visible { outline: 2px solid #a9f0d8; outline-offset: 2px; }
.content { flex: 1; min-height: 0; padding: .65rem clamp(.75rem, 2vw, 2rem); overflow: auto; }
</style>
