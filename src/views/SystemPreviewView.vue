<script setup>
import { computed } from 'vue'

const props = defineProps({ kind: { type: String, required: true } })
const personnel = computed(() => props.kind === 'personnel')
const evaluation = computed(() => props.kind === 'evaluation')
const previews = {
  personnel: { title: 'پرسنلی', description: 'نمای کلی یک پروندهٔ پرسنلی و بخش‌های مرتبط با اطلاعات کارکنان.' },
  organization: { title: 'چارت سازمانی', description: 'نمای کلی رابطهٔ واحدهای سازمان با مدیریت.' },
  evaluation: { title: 'ارزشیابی', description: 'نمای نمونهٔ شاخص‌ها و جمع‌بندی ارزشیابی عملکرد.' },
}
const preview = computed(() => previews[props.kind] ?? previews.organization)
const evaluationItems = [
  { title: 'کیفیت کار', status: 'بررسی‌شده' },
  { title: 'انجام به‌موقع وظایف', status: 'در حال بررسی' },
  { title: 'همکاری تیمی', status: 'بررسی‌شده' },
]
const units = ['منابع انسانی', 'عملیات', 'فناوری اطلاعات']
</script>

<template>
  <section class="preview-page" :class="{ personnel, evaluation }" aria-labelledby="system-preview-title">
    <RouterLink :to="{ name: 'systems' }" class="back-link"><span aria-hidden="true">→</span> بازگشت به انتخاب سامانه</RouterLink>
    <header class="preview-header">
      <span class="badge">نسخهٔ نمایشی</span>
      <h1 id="system-preview-title">{{ preview.title }}</h1>
      <p>{{ preview.description }}</p>
    </header>
    <figure class="preview-figure">
      <div v-if="personnel" class="illustration personnel-illustration" role="img" aria-label="تصویر نمونهٔ پروندهٔ پرسنلی با بخش‌های مشخصات فردی، اطلاعات شغلی و سوابق کاری">
        <div class="profile-frame" aria-hidden="true">
          <div class="profile-head">
            <div class="avatar">
              <svg viewBox="0 0 48 48" width="38" height="38" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="24" cy="17" r="7"/><path d="M11 38v-2a13 13 0 0 1 26 0v2" stroke-linecap="round"/></svg>
            </div>
            <div><strong>پروفایل نمونهٔ کارکنان</strong><small>نمای اطلاعات پرسنلی</small></div>
          </div>
          <div class="profile-sections">
            <div v-for="label in ['مشخصات فردی', 'اطلاعات شغلی', 'سوابق کاری']" :key="label" class="profile-tile">
              <span>{{ label }}</span><i></i><i></i>
            </div>
          </div>
        </div>
      </div>
      <div v-else-if="evaluation" class="illustration" role="img" aria-label="نمونهٔ فرم ارزشیابی عملکرد با شاخص‌های کیفیت کار، انجام به‌موقع وظایف و همکاری تیمی">
        <div class="evaluation-frame" aria-hidden="true">
          <div class="profile-head">
            <div class="avatar">
              <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4H5a1 1 0 0 0-1 1v15h16V5a1 1 0 0 0-1-1h-3M9 3h6v4H9zm-1 10 3 3 5-5"/></svg>
            </div>
            <div><strong>ارزشیابی نمونهٔ عملکرد</strong><small>مرور وضعیت شاخص‌ها</small></div>
          </div>
          <div v-for="item in evaluationItems" :key="item.title" class="evaluation-row">
            <span>{{ item.title }}</span><span class="badge">{{ item.status }}</span>
          </div>
        </div>
      </div>
      <div v-else class="illustration organization-illustration" role="img" aria-label="نمودار نمونه: منابع انسانی، عملیات و فناوری اطلاعات زیرمجموعهٔ مدیریت‌اند">
        <div class="chart" aria-hidden="true">
          <div class="chart-node chart-root">مدیریت</div>
          <div class="chart-trunk"></div>
          <div class="chart-units">
            <div v-for="unit in units" :key="unit" class="chart-branch"><span class="chart-node">{{ unit }}</span></div>
          </div>
        </div>
      </div>
      <figcaption>این نما با داده‌های نمونه ساخته شده است و به اطلاعات واقعی سازمان متصل نیست.</figcaption>
    </figure>
  </section>
</template>

<style scoped>
.preview-page { --accent: #fcd34d; --line: #a5804a; padding-block: 2rem; color: #f1f5f9; }
.preview-page.personnel { --accent: #6ee7b7; --line: #3e806c; }
.preview-page.evaluation { --accent: #f9a8d4; --line: #905a80; }
.back-link { display: inline-flex; align-items: center; gap: .45rem; color: #bfdbfe; font-size: .9rem; }
.back-link:hover { text-decoration: underline; }
.preview-header { margin-block: 1.5rem; }
.badge { display: inline-block; color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, transparent); border-radius: 999px; padding: .25rem .75rem; font-size: .78rem; }
h1 { margin-block: .5rem; font-weight: 800; font-size: clamp(1.65rem, 5vw, 2.35rem); }
p, figcaption, small { color: #b6c3d5; }
.preview-figure { margin: 0; overflow: hidden; border: 1px solid #ffffff1c; border-radius: 1.35rem; background: #141e2d; }
.illustration { display: grid; place-items: center; min-height: 22rem; padding: clamp(.65rem, 4vw, 2rem); background: radial-gradient(ellipse at top, color-mix(in srgb, var(--accent) 13%, transparent), transparent 70%), radial-gradient(#ffffff20 1px, transparent 1px) 0 0 / 19px 19px; }
figcaption { padding: .9rem 1rem; border-top: 1px solid #ffffff1c; font-size: .85rem; }
.profile-frame { width: min(100%, 40rem); padding: clamp(.75rem, 3vw, 1.5rem); border: 1px solid var(--line); border-radius: 1.25rem; background: #162735; box-shadow: 0 14px 35px #0004; }
.profile-head { display: flex; align-items: center; gap: .8rem; padding-bottom: 1rem; }
.avatar { display: grid; place-items: center; width: 3.6rem; height: 3.6rem; flex: none; border-radius: 1rem; background: #254b46; color: var(--accent); }
.profile-head small { display: block; margin-top: .3rem; }
.profile-sections { display: grid; gap: .65rem; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.profile-tile { display: grid; gap: .6rem; padding: .8rem; border: 1px solid #ffffff20; border-radius: .7rem; background: #ffffff08; font-size: .82rem; }
.profile-tile i { display: block; width: 90%; height: .34rem; border-radius: 99px; background: #58837d80; }
.profile-tile i:last-child { width: 60%; }
.evaluation-frame { width: min(100%, 32rem); padding: clamp(.75rem, 3vw, 1.5rem); border: 1px solid var(--line); border-radius: 1.25rem; background: #2e2337; box-shadow: 0 14px 35px #0004; }
.evaluation-frame .avatar { background: #563448; }
.evaluation-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .35rem; padding-block: .65rem; border-top: 1px solid #ffffff20; font-size: .85rem; }
.chart { width: min(100%, 42rem); text-align: center; }
.chart-node { display: inline-grid; place-items: center; padding: .75rem .35rem; border: 1px solid var(--line); border-radius: .8rem; color: #fff1cf; background: #383029; overflow-wrap: anywhere; }
.chart-root { min-width: 38%; background: #594429; font-weight: 700; }
.chart-trunk { width: 1px; height: 1.5rem; background: var(--line); margin-inline: auto; }
.chart-units { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.chart-branch { position: relative; display: grid; padding: 1.5rem .2rem 0; font-size: clamp(.72rem, 2.5vw, .96rem); }
.chart-branch::before, .chart-branch::after { content: ''; position: absolute; top: 0; background: var(--line); }
.chart-branch::before { inset-inline: 0; height: 1px; }
.chart-branch:first-child::before { inset-inline-start: 50%; }
.chart-branch:last-child::before { inset-inline-end: 50%; }
.chart-branch::after { inset-inline-start: 50%; width: 1px; height: 1.5rem; }
@media (max-width: 530px) { .profile-sections { grid-template-columns: 1fr; } }
</style>
