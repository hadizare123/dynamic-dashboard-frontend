<script setup>
import { onBeforeUnmount, ref } from 'vue'
import { UiButton, UiPanel, UiLoading, UiAlert } from '../shared/ui'

const root = document.documentElement
const originalTheme = root.dataset.theme
const light = ref(originalTheme === 'light')
const saving = ref(false)
const saved = ref(false)
const visible = ref(true)
let timer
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
.examples, .stack { display: grid; gap: 1rem; }
@media (min-width: 900px) {
  .examples { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); }
  .notices { grid-row: span 2; }
  .sample { grid-column: 1 / -1; }
}
</style>
