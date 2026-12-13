<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { apiFetch } from '../../api/authApi'

const props = defineProps({
  sourceId: Number, schemaName: String, panelId: String, version: String, current: Function, applyPlan: Function,
  populated: Boolean, manual: Boolean, disabled: Boolean, busy: Boolean, canUndo: Boolean,
})
const emit = defineEmits(['undo'])
const question = ref(''), reply = ref(null), error = ref(''), message = ref('')
const loading = ref(false), applying = ref(false), proposedVersion = ref('')
const examples = [
  ['تعداد کل', 'تعداد ردیف‌های جدول اصلی را نشان بده'],
  ['شمارش گروهی', 'تعداد را به تفکیک گروه مرتبط نشان بده'],
  ['مرتب‌سازی', 'خروجی بوم فعلی را بر اساس معیار اصلی از بیشترین به کمترین مرتب کن'],
]
const stale = computed(() => Boolean(reply.value) && props.version !== proposedVersion.value)
let request
function clear() {
  request?.abort()
  request = null
  loading.value = false
  reply.value = null
  error.value = message.value = ''
}
watch(() => props.sourceId, () => { clear(); question.value = '' }, { flush: 'sync' })
watch(() => props.schemaName, () => {
  if (request || reply.value?.status !== 'plan') clear()
}, { flush: 'sync' })
onBeforeUnmount(clear)
async function suggest(selectedTable) {
  if (!props.schemaName || props.disabled || props.busy || applying.value || !question.value.trim()) return
  clear()
  const controller = new AbortController()
  request = controller
  proposedVersion.value = props.version
  loading.value = true
  try {
    const response = await apiFetch(`/api/admin/dashboard/queries/builder/sources/${props.sourceId}/assistant/propose`, {
      method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: question.value.trim(), schema_name: props.schemaName, current: props.current(),
        selected_table: typeof selectedTable === 'string' ? selectedTable : undefined }),
    })
    const data = await response.json().catch(() => null)
    if (!response.ok || !['plan', 'clarify', 'unsupported'].includes(data?.status)) {
      throw new Error(typeof data?.detail === 'string' ? data.detail : 'پیشنهاد طرح ممکن نشد؛ تنظیمات و ورودی دستیار را بررسی کنید.')
    }
    if (!controller.signal.aborted) reply.value = data
  } catch (e) {
    if (!controller.signal.aborted) error.value = e.message || 'ارتباط با دستیار ممکن نشد.'
  } finally {
    if (request === controller) { request = null; loading.value = false }
  }
}
async function apply() {
  if (stale.value || props.disabled || props.busy || applying.value || reply.value?.status !== 'plan') return
  applying.value = true
  error.value = ''
  const source = props.sourceId
  try {
    await props.applyPlan(reply.value.plan, proposedVersion.value)
    if (source === props.sourceId) {
      clear()
      message.value = 'طرح روی بوم اعمال شد؛ پیش‌نمایش اجرا نشده است.'
    }
  } catch (e) {
    if (source === props.sourceId) error.value = e.message || 'اعمال طرح ممکن نشد.'
  } finally { applying.value = false }
}
function undo() {
  emit('undo')
  clear()
  message.value = 'بوم به وضعیت پیش از اعمال دستیار برگشت.'
}
</script>

<template>
  <aside class="assistant" :id="panelId" aria-label="دستیار فارسی بوم">
    <header><div><span class="eye">✦ دستیار ساخت گزارش</span><h2>با بوم فارسی حرف بزن</h2></div><span class="pill">مدل محلی</span></header>
    <div class="prompt">
      <label :for="`${panelId}-prompt`">چه گزارشی می‌خواهی؟</label>
      <textarea :id="`${panelId}-prompt`" v-model="question" rows="3" maxlength="600" :disabled="disabled || applying"
        placeholder="مثلاً: تعداد درخواست‌ها را به تفکیک واحد نشان بده" @input="clear" @keydown.ctrl.enter.prevent="suggest" @keydown.meta.enter.prevent="suggest"></textarea>
      <button class="accent" type="button" :disabled="!schemaName || disabled || busy || loading || applying || !question.trim()" @click="suggest">{{ loading ? 'در حال پیشنهاد…' : 'پیشنهاد طرح' }}</button>
    </div>
    <p v-if="!schemaName" class="small" role="status">ابتدا اسکیمای گزارش را از فهرست بوم انتخاب کنید.</p>
    <div class="examples" aria-label="درخواست‌های نمونه">
      <button v-for="[label, example] in examples" :key="label" type="button" :disabled="!schemaName || disabled || busy || loading || applying" @click="question = example; suggest()">{{ label }}</button>
    </div>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <section v-if="reply?.status === 'plan'" class="response pending" aria-live="polite">
      <b>طرح پیشنهادی · هنوز اعمال نشده</b>
      <ul><li v-for="item in reply.summary" :key="item">{{ item }}</li></ul>
      <p v-if="populated" class="small">با اعمال، طرح پیشنهادی جای طرح فعلی بوم را می‌گیرد.</p>
      <p v-if="manual" class="small">SQL دستی دست‌نخورده می‌ماند. برای پیش‌نمایش طرح، ابتدا به SQL بوم برگردید.</p>
      <p v-if="stale" class="error">بوم تغییر کرده است؛ دوباره «پیشنهاد طرح» را بزنید.</p>
      <div class="actions"><button class="accent mint" type="button" :disabled="disabled || busy || stale || applying" @click="apply">{{ applying ? 'در حال اعمال…' : 'اعمال روی بوم' }}</button><button type="button" :disabled="applying" @click="clear">رد پیشنهاد</button></div>
    </section>
    <section v-else-if="reply" class="response" aria-live="polite">
      <b>{{ reply.status === 'clarify' ? 'یک سؤال برای روشن‌شدن درخواست' : 'این درخواست در دامنهٔ فعلی دستیار نیست' }}</b>
      <p>{{ reply.message }}</p>
      <div v-if="reply.choices?.length" class="examples">
        <button v-for="choice in reply.choices" :key="choice.name" type="button"
          :disabled="disabled || busy || loading || applying" @click="suggest(choice.name)">
          {{ choice.label }} · <bdi>{{ choice.name }}</bdi>
        </button>
      </div>
      <button type="button" @click="clear">بستن پیام</button>
    </section>
    <p v-else class="small" role="status">{{ message || 'درخواست را فارسی بنویسید؛ SQL، دادهٔ خام یا اطلاعات اتصال وارد نکنید.' }}</p>
    <button v-if="canUndo" type="button" :disabled="disabled || busy || applying" @click="undo">↶ واگرد آخرین اعمال دستیار</button>
  </aside>
</template>
<style scoped>
.assistant{background:#221c30;border:1px solid #54446d;border-radius:15px;padding:.8rem;min-width:0;align-self:start;max-height:100%;overflow:auto;overflow-wrap:anywhere}
header,.actions{display:flex;align-items:center;justify-content:space-between;gap:.45rem;flex-wrap:wrap}h2{font-size:1rem;margin:.25rem 0 .6rem}.eye{font-size:.74rem;color:#d6bdfb}.pill{border-radius:999px;font-size:.68rem;background:#3b2b51;color:#ebd6ff;padding:.18rem .55rem}
.prompt{display:grid;gap:.45rem}.prompt label{font-size:.83rem}textarea{background:#111723;color:#f6efff;border:1px solid #63517d;border-radius:8px;padding:.6rem;font:inherit;font-size:.86rem;resize:vertical;min-height:4rem;min-width:0}
button{background:#302741;color:#fff;border:1px solid #655483;border-radius:8px;padding:.28rem .55rem;font:inherit;font-size:.78rem;cursor:pointer}button:disabled{opacity:.52;cursor:default}.accent{background:#cbb0ff;color:#241537;font-weight:700;border-color:transparent;padding:.42rem}.mint{background:#a9f0d8;color:#102620}
.examples{display:flex;flex-wrap:wrap;gap:.3rem;margin:.65rem 0}.response{border:1px solid #63517d;padding:.6rem;border-radius:10px;margin:.55rem 0;font-size:.82rem}.pending{border-style:dashed;border-color:#ba9de7}.response p,.small{color:#d4c8e5}.small{font-size:.78rem}.response p{margin:.4rem 0}.response ul{margin:.5rem 0;padding-inline-start:1rem}.actions{justify-content:start;margin-top:.5rem}.assistant p.error{color:#ffbdcd}
</style>
