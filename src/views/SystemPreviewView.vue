<script setup>
import { computed, defineAsyncComponent, ref } from 'vue'

const OrganizationChart = defineAsyncComponent(() => import('../modules/organization/views/OrganizationChart.vue'))

const props = defineProps({ kind: { type: String, required: true } })
const personnel = computed(() => props.kind === 'personnel')
const evaluation = computed(() => props.kind === 'evaluation')
const previews = {
  personnel: { title: 'پرسنلی', description: 'نمای کلی یک پروندهٔ پرسنلی و بخش‌های مرتبط با اطلاعات کارکنان.' },
  organization: { title: 'چارت سازمانی', description: 'برای دیدن افراد منتصب به هر واحد، روی نود آن در چارت کلیک کنید.' },
  evaluation: { title: 'ارزشیابی', description: 'نمای نمونهٔ شاخص‌ها و جمع‌بندی ارزشیابی عملکرد.' },
}
const preview = computed(() => previews[props.kind] ?? previews.organization)
const evaluationItems = [
  { title: 'کیفیت کار', status: 'بررسی‌شده' },
  { title: 'انجام به‌موقع وظایف', status: 'در حال بررسی' },
  { title: 'همکاری تیمی', status: 'بررسی‌شده' },
]
const management = { id: 'management', label: 'مدیریت' }
const units = [
  { id: 'hr', label: 'منابع انسانی' },
  { id: 'operations', label: 'عملیات' },
  { id: 'it', label: 'فناوری اطلاعات' },
]

// Fictional preview data keyed by chart node ID; portraits are drawn locally.
const appointments = {
  management: [
    { id: '1001', name: 'امیر رضایی', title: 'مدیر سازمان', skin: '#dca47e', hair: '#303746', outfit: '#405d87', backdrop: '#c6d8ef' },
  ],
  hr: [
    { id: '1101', name: 'نگار احمدی', title: 'رئیس منابع انسانی', skin: '#e9b08a', hair: '#50342d', outfit: '#814e72', backdrop: '#edd3e4', longHair: true },
    { id: '1102', name: 'سارا موسوی', title: 'کارشناس امور کارکنان', skin: '#c88f65', hair: '#292739', outfit: '#5f588a', backdrop: '#dfd8f5', longHair: true },
  ],
  operations: [
    { id: '1201', name: 'علی کریمی', title: 'سرپرست عملیات', skin: '#b97d57', hair: '#372b2b', outfit: '#416c5a', backdrop: '#c8e4d5' },
    { id: '1202', name: 'محمد نظری', title: 'کارشناس برنامه‌ریزی عملیات', skin: '#e4a77c', hair: '#513827', outfit: '#885742', backdrop: '#f1ddcb' },
  ],
  it: [
    { id: '1301', name: 'مینا صادقی', title: 'سرپرست فناوری اطلاعات', skin: '#d99f76', hair: '#262b38', outfit: '#39647e', backdrop: '#cde5ee', longHair: true },
    { id: '1302', name: 'آرش محمدی', title: 'کارشناس سامانه‌ها', skin: '#ca936e', hair: '#453731', outfit: '#514e92', backdrop: '#dadcf4' },
  ],
}
const selectedNode = ref(null)
const selectedPeople = computed(() => appointments[selectedNode.value?.id] ?? [])
</script>

<template>
  <OrganizationChart v-if="props.kind === 'organization'" />
  <section v-else class="preview-page" :class="{ personnel, evaluation }" aria-labelledby="system-preview-title">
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
      <template v-else>
        <div class="illustration organization-illustration">
          <div class="chart" role="group" aria-label="واحدهای چارت سازمانی">
            <button type="button" class="chart-node chart-root" :aria-pressed="selectedNode?.id === management.id" aria-controls="chart-appointments" @click="selectedNode = management">{{ management.label }}</button>
            <div class="chart-trunk" aria-hidden="true"></div>
            <div class="chart-units">
              <div v-for="unit in units" :key="unit.id" class="chart-branch">
                <button type="button" class="chart-node" :aria-pressed="selectedNode?.id === unit.id" aria-controls="chart-appointments" @click="selectedNode = unit">{{ unit.label }}</button>
              </div>
            </div>
          </div>
        </div>
        <section id="chart-appointments" class="chart-appointments" aria-labelledby="chart-appointments-title">
          <h2 id="chart-appointments-title" aria-live="polite">{{ selectedNode ? `افراد منتصب به ${selectedNode.label}` : 'افراد منتصب' }}</h2>
          <p v-if="!selectedNode">یک نود را از چارت بالا انتخاب کنید.</p>
          <p v-else-if="!selectedPeople.length">فردی برای این واحد ثبت نشده است.</p>
          <ul v-else class="appointment-list">
            <li v-for="person in selectedPeople" :key="person.id" class="appointment-card">
              <svg class="appointment-portrait" viewBox="0 0 80 80" aria-hidden="true" focusable="false">
                <rect width="80" height="80" :fill="person.backdrop" />
                <path v-if="person.longHair" d="M20 61V32a20 20 0 0 1 40 0v29Z" :fill="person.hair" />
                <path d="M8 80v-1a24 24 0 0 1 24-24h16a24 24 0 0 1 24 24v1Z" :fill="person.outfit" />
                <path d="M34 47h12v10a6 6 0 0 1-12 0Z" :fill="person.skin" />
                <circle cx="40" cy="35" r="16" :fill="person.skin" />
                <path :d="person.longHair ? 'M24 35V31a16 16 0 0 1 32 0v4c-7-1-15-4-19-11-3 7-8 10-13 11Z' : 'M24 34v-4a16 16 0 0 1 32 0v4c-4-2-7-6-8-10-6 5-15 8-24 10Z'" :fill="person.hair" />
                <path d="M34 36h.1m11.9 0h.1M37 43q3 2 6 0" fill="none" stroke="#352a32" stroke-width="1.5" stroke-linecap="round" />
              </svg>
              <div>
                <h3>{{ person.name }}</h3>
                <p>{{ person.title }}</p>
                <small>شمارهٔ پرسنلی: <bdi>{{ person.id }}</bdi></small>
              </div>
            </li>
          </ul>
        </section>
      </template>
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
.chart-node { display: inline-grid; place-items: center; padding: .75rem .35rem; border: 1px solid var(--line); border-radius: .8rem; color: #fff1cf; background: #383029; overflow-wrap: anywhere; cursor: pointer; }
.chart-node:hover { border-color: var(--accent); }
.chart-node[aria-pressed="true"] { border-color: var(--accent); background: #6b5127; box-shadow: inset 0 0 0 1px var(--accent); }
.chart-node:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.chart-root { min-width: 38%; background: #594429; font-weight: 700; }
.chart-trunk { width: 1px; height: 1.5rem; background: var(--line); margin-inline: auto; }
.chart-units { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.chart-branch { position: relative; display: grid; padding: 1.5rem .2rem 0; font-size: clamp(.72rem, 2.5vw, .96rem); }
.chart-branch::before, .chart-branch::after { content: ''; position: absolute; top: 0; background: var(--line); }
.chart-branch::before { inset-inline: 0; height: 1px; }
.chart-branch:first-child::before { inset-inline-start: 50%; }
.chart-branch:last-child::before { inset-inline-end: 50%; }
.chart-branch::after { inset-inline-start: 50%; width: 1px; height: 1.5rem; }
.chart-appointments { padding: clamp(1rem, 3vw, 1.5rem); border-top: 1px solid #ffffff1c; }
.chart-appointments h2 { margin-block: 0 .65rem; color: var(--accent); font-weight: 700; }
.appointment-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: .75rem; margin: 0; padding: 0; list-style: none; }
.appointment-card { display: flex; align-items: center; gap: .8rem; padding: .85rem; border: 1px solid #ffffff22; border-radius: .85rem; background: #ffffff08; overflow-wrap: anywhere; }
.appointment-card h3 { font-weight: 700; }
.appointment-card small { display: block; margin-top: .25rem; }
.appointment-portrait { flex: none; width: 3.75rem; height: 3.75rem; border-radius: .65rem; }
@media (max-width: 530px) { .profile-sections { grid-template-columns: 1fr; } }
</style>
