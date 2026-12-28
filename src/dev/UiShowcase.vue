<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { UiButton, UiPanel, UiLoading, UiAlert, UiInput, UiSelect, UiCheckbox, UiModal, UiConfirmDialog } from '../shared/ui'
import UiTableShowcase from './UiTableShowcase.vue'

const root = document.documentElement
const originalTheme = root.dataset.theme
const light = ref(originalTheme === 'light')
const saving = ref(false)
const saved = ref(false)
const visible = ref(true)
const person = ref('')
const code = ref('')
const amount = ref('1250000')
const category = ref(null)
const accepted = ref(false)
const tried = ref(false)
const categories = [
  { value: 1, label: 'اداری' },
  { value: 2, label: 'پرسنلی' },
  { value: 3, label: 'مالی (غیرفعال)', disabled: true },
]
const fieldState = computed(() => JSON.stringify({
  person: person.value, code: code.value, amount: amount.value,
  category: category.value, accepted: accepted.value,
}, null, 2))
const valid = computed(() => !!person.value.trim() && category.value !== null && accepted.value)
let timer, confirmTimer
const modal = ref(false), confirmation = ref(false), confirming = ref(false)
const simulateError = ref(false), confirmationError = ref(''), confirmationResult = ref('')
function openConfirmation() {
  confirmationError.value = confirmationResult.value = ''
  confirmation.value = true
}
function runConfirmation() {
  if (confirming.value) return
  confirming.value = true
  confirmationError.value = ''
  confirmTimer = setTimeout(() => {
    confirming.value = false
    if (simulateError.value) confirmationError.value = 'خطای آزمایشی؛ هیچ داده‌ای حذف نشد.'
    else {
      confirmation.value = false
      confirmationResult.value = 'عملیات نمونه تأیید شد؛ هیچ داده‌ای حذف نشد.'
    }
  }, 850)
}
function toggleTheme() {
  light.value = !light.value
  root.dataset.theme = light.value ? 'light' : 'dark'
}
function simulateSave() {
  if (saving.value) return
  saving.value = true
  saved.value = false
  timer = setTimeout(() => {
    saving.value = false
    saved.value = true
  }, 1500)
}
onBeforeUnmount(() => {
  clearTimeout(timer)
  clearTimeout(confirmTimer)
  if (originalTheme === undefined) delete root.dataset.theme
  else root.dataset.theme = originalTheme
})
</script>

<template>
  <main class="ui-page showcase" dir="rtl" lang="fa">
    <div class="wrap">
      <div class="intro">
        <div><small>محیط توسعه / رابط کاربری</small><h1>کتابخانهٔ اجزای سامانه</h1></div>
        <UiButton variant="secondary" @click="toggleTheme">{{ light ? 'نمایش تم تیره' : 'نمایش تم روشن' }}</UiButton>
      </div>
      <UiPanel class="field-panel" title="دیالوگ‌ها">
        <template #actions><code>UI 3.3</code></template>
        <div class="row">
          <UiButton variant="secondary" @click="modal = true">باز کردن پنجره</UiButton>
          <UiButton variant="danger" @click="openConfirmation">تأیید حذف آزمایشی</UiButton>
        </div>
        <UiCheckbox v-model="simulateError" label="شبیه‌سازی خطای تأیید" />
        <p role="status">{{ confirmationResult }}</p>
        <UiModal v-model:open="modal" title="پیش‌نمایش پنجره" description="این پنجره فقط یک نمونهٔ توسعه‌ای است." dismiss-on-backdrop>
          <p>با Escape، دکمهٔ بستن یا کلیک بیرون از پنجره می‌توانید آن را ببندید.</p>
          <template #actions="{ dismiss }"><UiButton @click="dismiss">متوجه شدم</UiButton></template>
        </UiModal>
        <UiConfirmDialog v-model:open="confirmation" title="حذف آزمایشی" description="این عملیات به هیچ دادهٔ واقعی دست نمی‌زند." confirm-label="حذف آزمایشی" :busy="confirming" :error="confirmationError" danger @confirm="runConfirmation" />
      </UiPanel>
      <UiTableShowcase class="field-panel" />
      <UiPanel class="field-panel" title="ورودی‌های فرم">
        <template #actions><code>UI 3.2</code></template>
        <form class="form-demo" novalidate @submit.prevent="tried = true">
          <div class="field-grid">
            <UiInput v-model="person" name="person" label="نام و نام خانوادگی" placeholder="مثلاً علی کرمی"
              required normalize-persian :error="tried && !person.trim() ? 'نام را وارد کنید.' : ''" />
            <UiInput v-model="code" name="code" label="کد پرسنلی" mode="integer"
              placeholder="مثلاً ۰۰۱۲۳" hint="رقم‌های فارسی و عربی به انگلیسی تبدیل می‌شوند." />
            <UiInput v-model="amount" name="amount" label="مبلغ نمونه" mode="amount"
              hint="هنگام وارد کردن مبلغ، رقم‌ها از راست سه‌تا سه‌تا جدا می‌شوند." />
            <UiSelect v-model="category" name="category" label="دسته‌بندی" :options="categories" required
              :error="tried && category === null ? 'یک دسته‌بندی انتخاب کنید.' : ''" />
            <UiInput label="فقط خواندنی" model-value="شمارهٔ سند: ۱۲۴" readonly />
            <UiSelect label="فهرست غیرفعال" :model-value="3" :options="categories" disabled />
          </div>
          <UiCheckbox v-model="accepted" name="accepted" label="اطلاعات را تأیید می‌کنم" required
            :error="tried && !accepted ? 'برای ادامه، این گزینه را علامت بزنید.' : ''" />
          <div class="row">
            <UiButton type="submit">بررسی نمونه</UiButton>
            <span role="status">{{ tried ? (valid ? 'نمونه معتبر است.' : 'فیلدهای مشخص‌شده را بررسی کنید.') : '' }}</span>
          </div>
          <details>
            <summary>نمایش مقدار خام مدل</summary>
            <pre class="model-preview" dir="ltr" data-test="field-model">{{ fieldState }}</pre>
          </details>
        </form>
      </UiPanel>
      <div class="examples">
        <UiPanel title="دکمه‌ها">
          <template #actions><code>UiButton</code></template>
          <div class="row">
            <UiButton @click="simulateSave" :loading="saving" loading-label="در حال ذخیره…">ذخیرهٔ آزمایشی</UiButton>
            <UiButton variant="secondary">ثانویه</UiButton>
            <UiButton variant="danger">خطر</UiButton>
            <UiButton variant="ghost">بدون قاب</UiButton>
            <UiButton disabled>غیرفعال</UiButton>
          </div>
          <p class="hint">دکمهٔ ذخیره را بزنید تا حالت پردازش و نتیجه را ببینید.</p>
          <template #footer><span role="status">{{ saving ? 'در حال شبیه‌سازی…' : saved ? 'آزمایش موفق بود.' : 'آمادهٔ آزمایش' }}</span><small>بدون ارسال به سرور</small></template>
        </UiPanel>
        <UiPanel class="notices" title="پیام‌ها">
          <template #actions><code>UiAlert</code></template>
          <div class="stack">
            <UiAlert v-if="visible" title="راهنما" dismissible @dismiss="visible = false">برای پیش‌نمایش، یک سند انتخاب کنید.</UiAlert>
            <UiButton v-else variant="secondary" @click="visible = true">بازگرداندن راهنما</UiButton>
            <UiAlert variant="success" title="موفق">سند در بایگانی ثبت شد.</UiAlert>
            <UiAlert variant="warning" title="هشدار">دسته‌بندی سند مشخص نشده است.</UiAlert>
            <UiAlert variant="error" title="خطا">قالب فایل پشتیبانی نمی‌شود.</UiAlert>
          </div>
        </UiPanel>
        <UiPanel title="بارگذاری">
          <template #actions><code>UiLoading</code></template>
          <div class="row"><UiLoading label="دریافت فهرست اسناد…" /><UiLoading compact /><UiButton loading loading-label="در حال ثبت…" /></div>
        </UiPanel>
        <UiPanel class="sample" title="پنل نمونه">
          <template #actions><code>UiPanel</code></template>
          سرصفحه، محتوای اصلی، بخش عملیات و پاصفحه را می‌توانید جداگانه تنظیم کنید.
          <template #footer>تغییر تم فقط تا زمان خروج از این صفحه باقی می‌ماند.</template>
        </UiPanel>
      </div>
    </div>
  </main>
</template>

<style scoped>
.showcase { min-height: 100dvh; background: color-mix(in srgb, var(--ui-surface) 92%, var(--ui-focus)); padding: clamp(1rem, 4vw, 3rem); font-size: .94rem; line-height: 1.8; }
.wrap { max-width: 68rem; margin: auto; }
.intro, .row { display: flex; align-items: center; gap: .8rem; flex-wrap: wrap; }
.intro { justify-content: space-between; margin-bottom: 1.5rem; }
h1 { font-size: clamp(1.4rem, 3vw, 2rem); font-weight: 700; }
small, .hint { color: var(--ui-muted); font-size: .875rem; }
.hint { margin-top: 1rem; }
code { direction: ltr; color: var(--ui-focus); background: var(--ui-subtle); padding: .1rem .6rem; border-radius: .45rem; }
.examples, .stack, .form-demo, .field-grid { display: grid; gap: 1rem; }
.field-panel { margin-bottom: 1rem; }
summary { cursor: pointer; color: var(--ui-focus); }
.model-preview { margin-top: .5rem; padding: .75rem; white-space: pre-wrap; overflow-wrap: anywhere; background: var(--ui-subtle); border-radius: .5rem; }
@media (min-width: 620px) {
  .field-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (min-width: 900px) {
  .examples { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); }
  .notices { grid-row: span 2; }
  .sample { grid-column: 1 / -1; }
}
</style>
