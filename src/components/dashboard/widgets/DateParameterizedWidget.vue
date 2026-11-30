<script setup>
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { fetchWidgetData } from '../../../api/dashboardApi'
import DateParameterFields from '../DateParameterFields.vue'
import { dateParameterValues } from '../dateParameters.js'

const props = defineProps({
  dashboardId: { type: Number, required: true },
  widget: { type: Object, required: true },
  schema: { type: Array, required: true },
  renderer: { type: Object, required: true },
  refreshVersion: { type: Number, required: true }
})

const draft = ref({})
const applied = shallowRef(null)
const result = shallowRef(null)
const busy = ref('')
const applyError = ref('')
const refreshError = ref('')
let inFlight = null

const hasPendingEdits = computed(() =>
  applied.value !== null &&
  props.schema.some(({ name }) => {
    const value = Object.hasOwn(draft.value, name) ? draft.value[name] || null : null
    return value !== applied.value[name]
  })
)

async function run(parameters, mode) {
  if (busy.value) return

  const controller = new AbortController()
  inFlight = controller
  busy.value = mode

  try {
    const next = await fetchWidgetData(
      props.dashboardId,
      props.widget.widgetId,
      parameters,
      controller.signal
    )

    if (controller.signal.aborted) return

    result.value = next
    if (mode === 'apply') applied.value = parameters
    refreshError.value = ''
  } catch (error) {
    if (controller.signal.aborted) return

    if ([401, 403, 404, 409].includes(error.status)) {
      applied.value = null
      result.value = null
    }

    if (mode === 'apply') {
      applyError.value = error.message
    } else {
      refreshError.value = `به‌روزرسانی ویجت ناموفق بود: ${error.message}`
    }
  } finally {
    if (inFlight === controller) {
      busy.value = ''
      inFlight = null
    }
  }
}

function apply() {
  if (busy.value) return

  try {
    const parameters = dateParameterValues(props.schema, draft.value)
    applyError.value = ''
    run(parameters, 'apply')
  } catch (error) {
    applyError.value = error.message
  }
}

watch(
  () => props.refreshVersion,
  () => {
    if (applied.value !== null) run(applied.value, 'refresh')
  },
  { flush: 'post' }
)

onBeforeUnmount(() => inFlight?.abort())
</script>

<template>
  <section
    class="flex h-full min-h-0 min-w-0 flex-col gap-2 overflow-y-auto rounded-2xl border border-white/10 bg-[#211e28] p-3"
    dir="rtl"
  >
    <form class="shrink-0 space-y-2" :aria-busy="Boolean(busy)" @submit.prevent="apply">
      <h3 v-if="!result" class="font-bold text-white">{{ widget.widgetTitle }}</h3>

      <DateParameterFields v-model="draft" :schema="schema" />

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          :disabled="Boolean(busy)"
          class="rounded-lg bg-sky-700 px-3 py-1.5 text-sm font-bold text-white hover:bg-sky-600 disabled:opacity-60"
        >
          {{ busy === 'apply' ? 'در حال دریافت…' : 'اعمال فیلتر' }}
        </button>

        <span v-if="busy === 'refresh'" role="status" class="text-xs text-sky-300">
          در حال به‌روزرسانی…
        </span>
        <span v-else-if="!result && !busy" class="text-xs text-gray-400">
          پس از اعمال فیلتر، داده‌ها نمایش داده می‌شوند.
        </span>
        <span v-else-if="hasPendingEdits && !busy" class="text-xs text-amber-200">
          تاریخ‌های جدید هنوز اعمال نشده‌اند.
        </span>
      </div>

      <p v-if="applyError" role="alert" class="text-sm text-rose-300">{{ applyError }}</p>
      <p v-if="refreshError" role="alert" class="text-sm text-rose-300">{{ refreshError }}</p>
    </form>

    <component
      v-if="result"
      :is="renderer"
      :widget="widget"
      :data="result.data ?? []"
      :columns="result.columns ?? []"
      :status="result.status ?? 'OK'"
      class="min-h-0 flex-1"
    />
  </section>
</template>
