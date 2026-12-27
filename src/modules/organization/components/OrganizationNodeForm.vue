<script setup>
import { nextTick, onMounted, ref } from 'vue'
import DateParameterFields from '../../../components/dashboard/DateParameterFields.vue'
import { apiFetch } from '../../../api/authApi'

const props = defineProps({ parent: { type: Object, required: true } })
const emit = defineEmits(['cancel', 'saved'])
const name = ref(''), code = ref(''), isposition = ref(true)
const dates = ref({ start_date: '', end_date: '' })
const nameInput = ref(null), busy = ref(false), error = ref('')
const dateSchema = [
  { name: 'start_date', label: 'تاریخ شروع', required: true },
  { name: 'end_date', label: 'تاریخ پایان', required: false },
]

onMounted(() => nextTick(() => nameInput.value?.focus()))

async function save() {
  if (busy.value) return
  error.value = ''
  if (!dates.value.start_date) {
    error.value = 'تاریخ شروع را وارد کنید.'
    return
  }
  if (dates.value.end_date && dates.value.end_date < dates.value.start_date) {
    error.value = 'تاریخ پایان نمی‌تواند پیش از تاریخ شروع باشد.'
    return
  }
  busy.value = true
  try {
    const response = await apiFetch('/api/organization/chart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parent_id: Number(props.parent.id), name: name.value.trim(), ucode: code.value.trim(),
        isposition: isposition.value, start_date: dates.value.start_date, end_date: dates.value.end_date || null,
      }),
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(typeof payload.detail === 'string' ? payload.detail : 'اطلاعات واردشده معتبر نیست.')
    emit('saved', payload)
  } catch (exception) {
    error.value = exception.message || 'ثبت گره انجام نشد.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="node-dialog-backdrop" @click.self="!busy && emit('cancel')" @keydown.esc.stop="!busy && emit('cancel')">
    <section class="node-dialog" role="dialog" aria-modal="true" aria-labelledby="node-form-title" dir="rtl">
      <header>
        <div><h2 id="node-form-title">درج گره جدید</h2><p>زیرمجموعهٔ {{ parent.title }}<span v-if="parent.code"> · کد {{ parent.code }}</span></p></div>
        <button type="button" class="close" aria-label="بستن" :disabled="busy" @click="emit('cancel')">×</button>
      </header>
      <form @submit.prevent="save">
        <label>عنوان <span class="required">*</span><input ref="nameInput" v-model.trim="name" required maxlength="255" /></label>
        <label>کد <span class="required">*</span><input v-model.trim="code" required maxlength="100" /></label>
        <label>نوع <span class="required">*</span><select v-model="isposition"><option :value="true">پست سازمانی</option><option :value="false">واحد سازمانی</option></select></label>
        <DateParameterFields v-model="dates" :schema="dateSchema" />
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <div class="actions">
          <button type="submit" class="save" :disabled="busy">{{ busy ? 'در حال ثبت…' : 'ثبت گره' }}</button>
          <button type="button" :disabled="busy" @click="emit('cancel')">انصراف</button>
        </div>
      </form>
    </section>
  </div>
</template>

<style scoped>
.node-dialog-backdrop { position:fixed; inset:0; z-index:300; display:grid; place-items:center; padding:16px; background:#0009; }
.node-dialog { box-sizing:border-box; width:min(540px,100%); max-height:calc(100dvh - 32px); overflow:auto; padding:22px; border:1px solid var(--skin-line,#504857); border-radius:16px; background:var(--skin-panel,#211e28); color:var(--skin-text,#f1f5f9); box-shadow:0 20px 60px #0008; }
header { display:flex; justify-content:space-between; align-items:start; gap:12px; margin-bottom:18px; }
h2 { margin:0; font-size:19px; font-weight:700; }
header p { margin:6px 0 0; color:var(--skin-muted,#a2aec2); font-size:13px; }
button { font:inherit; cursor:pointer; border:1px solid var(--skin-line,#504857); border-radius:8px; padding:8px 15px; color:inherit; background:transparent; }
.close { padding:0; width:34px; height:34px; font-size:22px; }
form { display:grid; gap:15px; }
label { display:grid; grid-template-columns:auto 1fr; align-items:center; gap:5px; font-size:14px; font-weight:600; }
label input,label select { grid-column:1 / -1; box-sizing:border-box; width:100%; padding:10px 12px; border:1px solid var(--skin-line,#504857); border-radius:9px; color:inherit; background:var(--skin-raised,#302c39); font:inherit; box-shadow:inset 3px 4px 9px #0005; }
.required,.error { color:#fb7185; }
.error { margin:0; font-size:13px; }
.actions { display:flex; gap:10px; }
.save { background:#059669; color:white; border-color:#059669; }
button:disabled { opacity:.55; cursor:wait; }
</style>
