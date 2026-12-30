<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { apiFetch } from '../../../api/authApi'
import PersonnelAppointments from './PersonnelAppointments.vue'

const route = useRoute()
const personnel = ref(null)
const loading = ref(false)
const error = ref('')
let requestVersion = 0

watch(() => route.params.personnelId, async (rawId) => {
  const version = ++requestVersion
  personnel.value = null
  error.value = ''
  loading.value = false
  const id = Number(rawId)
  if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId) || !Number.isSafeInteger(id)) {
    error.value = 'شناسه پرسنل معتبر نیست.'
    return
  }
  loading.value = true
  try {
    const response = await apiFetch(`/api/personnel/${id}`)
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(typeof payload.detail === 'string' ? payload.detail : 'دریافت اطلاعات پرسنل انجام نشد.')
    if (version === requestVersion) personnel.value = payload
  } catch (exception) {
    if (version === requestVersion) error.value = exception.message || 'دریافت اطلاعات پرسنل انجام نشد.'
  } finally {
    if (version === requestVersion) loading.value = false
  }
}, { immediate: true })

onBeforeUnmount(() => { requestVersion++ })
</script>

<template>
  <main class="appointments-page" dir="rtl">
    <RouterLink class="back-link" :to="{ name: 'personnel-last-command' }">بازگشت به اطلاعات پرسنلی</RouterLink>
    <p v-if="loading" role="status">در حال دریافت اطلاعات پرسنل...</p>
    <p v-else-if="error" class="error-message" role="alert">{{ error }}</p>
    <PersonnelAppointments v-else-if="personnel" :key="personnel.id" :personnel="personnel" />
  </main>
</template>

<style scoped>
.appointments-page { min-height: 100%; padding: 32px clamp(18px, 5vw, 72px); color: var(--skin-text, #eef2ff); background: var(--skin-panel, #17151c); }
.back-link { display: inline-block; margin-bottom: 16px; color: var(--skin-accent, #93c5fd); }
.error-message { color: #fb7185; }
</style>
