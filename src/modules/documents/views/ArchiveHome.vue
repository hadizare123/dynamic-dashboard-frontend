<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { sessionUser } from '../../../api/authApi'
import { archiveHome, archiveGroupLocation, useArchiveMenu } from '../archiveNavigation'

const route = useRoute()
const menu = useArchiveMenu()
const selectedGroup = computed(() => {
  const path = typeof route.query.group === 'string' ? route.query.group.split('/') : []
  let items = menu.value
  const parents = []
  for (const id of path) {
    const group = items.find(item => item.kind === 'group' && item.id === id)
    if (!group) return { items: menu.value, parents: [], missing: true }
    parents.push(group)
    items = group.children
  }
  return { items, parents, missing: false }
})
const group = computed(() => selectedGroup.value.parents.at(-1))
const backTo = computed(() => archiveGroupLocation(selectedGroup.value.parents.slice(0, -1).map(item => item.id)))
const today = new Intl.DateTimeFormat('fa-IR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date())
const descriptions = {
  documents: 'جست‌وجو و مشاهدهٔ پرونده‌ها',
  'archive-settings': 'مدیریت مسیرهای بایگانی',
  'archive-categories': 'مدیریت دسته‌های اسناد',
  'archive-convert-pdf': 'تبدیل تصاویر به سند PDF',
  'archive-pdf-pending': 'بررسی و ثبت اسناد آماده',
}
const icons = {
  documents: 'M4 5h7l2 2h7v12H4z M4 10h16',
  'archive-settings': 'M4 7h16 M4 17h16 M8 4v6 M16 14v6',
  'archive-categories': 'M4 5h7l2 2h7v12H4z M8 13h8 M8 16h5',
  'archive-convert-pdf': 'M7 3h7l4 4v14H7z M14 3v5h4 M10 13h5 M10 17h5',
  'archive-pdf-pending': 'M12 3a9 9 0 1 0 9 9 M12 7v5l3 2 M16 5l2 2 4-4',
}
</script>

<template>
  <main class="archive-home" dir="rtl">
    <div class="archive-home__inner">
      <header class="archive-header">
        <div>
          <span class="archive-eyebrow">سامانهٔ بایگانی اسناد</span>
          <h1 id="archive-home-title">سلام<span v-if="sessionUser?.username">، {{ sessionUser.username }}</span> <span class="accent">!</span></h1>
          <p>به فضای کاری بایگانی خوش آمدید.</p>
        </div>
        <time class="archive-date">{{ today }}</time>
      </header>

      <section class="archive-overview" aria-label="نمای کلی بایگانی">
        <div class="overview-main">
          <span class="overview-badge">فضای کاری شما</span>
          <h2>اسناد سازمان، در یک نگاه</h2>
          <p>از میانبرهای پایین صفحه به پرونده‌های پرسنلی، دسته‌بندی اسناد و سایر بخش‌های بایگانی دسترسی داشته باشید.</p>
          <svg class="overview-illustration" viewBox="0 0 120 120" fill="none" aria-hidden="true">
            <rect x="20" y="34" width="80" height="65" rx="12" stroke="currentColor" stroke-width="3"/>
            <path d="M15 34h90V25a8 8 0 0 0-8-8H23a8 8 0 0 0-8 8v9ZM46 55h28M40 69h40M44 83h32" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
          </svg>
        </div>
      </section>

    <section class="archive-shortcuts" :aria-labelledby="group ? 'archive-shortcuts-title' : undefined" :aria-label="group ? undefined : 'فرم‌های بایگانی'">
      <nav v-if="group || selectedGroup.missing" aria-label="مسیر میانبرها" class="archive-shortcuts__path">
        <RouterLink :to="archiveHome">همهٔ میانبرها</RouterLink>
        <template v-for="(parent, index) in selectedGroup.parents" :key="parent.key">
          <span aria-hidden="true">/</span>
          <span v-if="index === selectedGroup.parents.length - 1" aria-current="page">{{ parent.label }}</span>
          <RouterLink v-else :to="parent.to">{{ parent.label }}</RouterLink>
        </template>
      </nav>
      <header class="archive-shortcuts__header">
        <div>
          <h2 id="archive-shortcuts-title">{{ group ? group.label : 'دسترسی سریع' }}</h2>
          <p>بخش موردنظر خود را انتخاب کنید.</p>
        </div>
         <RouterLink v-if="group" :to="backTo" class="archive-shortcuts__back">بازگشت</RouterLink>
      </header>
      <p v-if="selectedGroup.missing" role="status">این گروه در منوی فعلی شما در دسترس نیست.</p>
      <p v-if="!selectedGroup.items.length" role="status">هنوز فرمی در منوی شما در دسترس نیست.</p>
      <ul v-else class="archive-shortcuts__grid">
        <li v-for="item in selectedGroup.items" :key="item.key">
          <RouterLink :to="item.to" class="archive-shortcuts__card">
            <span class="archive-shortcuts__top">
              <span class="archive-shortcuts__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path :d="icons[item.key] || 'M4 5h7l2 2h7v12H4z M8 13h8'" /></svg>
              </span>
              <span class="archive-shortcuts__arrow" aria-hidden="true">←</span>
            </span>
            <span class="archive-shortcuts__text">
              <strong>{{ item.label }}</strong>
              <small>{{ item.kind === 'group' ? 'مشاهدهٔ زیرمنوها' : descriptions[item.key] || 'ورود به این بخش' }}</small>
            </span>
          </RouterLink>
        </li>
      </ul>
    </section>
    </div>
  </main>
</template>

<style scoped>
.archive-home {
  --archive-color: var(--system-color, #a855f7);
  --archive-panel: var(--skin-panel, #262132);
  --archive-raised: var(--skin-raised, #332741);
  --archive-line: var(--skin-line, #625176);
  --archive-accent: var(--skin-accent, #e0cbff);
  --archive-muted: var(--skin-muted, #d0c7dc);
  --archive-text: #f4f1f8;
  min-height: 100vh;
  min-height: 100dvh;
  padding: clamp(1rem, 4vw, 3.5rem);
  color: var(--archive-text);
}

.archive-home__hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: clamp(1.5rem, 5vw, 4rem);
  max-width: 64rem;
  margin-inline: auto;
  padding: clamp(1.4rem, 4vw, 3.5rem);
  border: 1px solid var(--archive-line);
  border-radius: 1.5rem;
  background: linear-gradient(135deg, var(--archive-panel), var(--archive-raised));
  box-shadow: 0 20px 50px #0003;
}

.archive-home__eyebrow {
  display: inline-block;
  padding: .35rem .8rem;
  border: 1px solid var(--archive-line);
  border-radius: 999px;
  background: var(--archive-panel);
  color: var(--archive-accent);
  font-size: .8rem;
  font-weight: 600;
}

.archive-home h1 {
  margin-block: 1rem .6rem;
  font-size: clamp(1.5rem, 3.2vw, 2.6rem);
  font-weight: 700;
  line-height: 1.45;
}

.archive-home p {
  margin: 0;
  color: var(--archive-muted);
  line-height: 1.9;
}

.archive-home__art {
  display: grid;
  place-items: center;
  width: clamp(5rem, 14vw, 10rem);
  aspect-ratio: 1;
  border: 1px solid var(--archive-line);
  border-radius: 28%;
  background: linear-gradient(155deg, var(--archive-raised), var(--archive-panel));
  color: var(--archive-accent);
}

.archive-home__art svg {
  display: block;
  width: 64%;
}

.archive-home__art-body { fill: var(--archive-panel); }
.archive-home__art-lid { fill: var(--archive-raised); }

.archive-shortcuts { max-width: 64rem; margin: 2rem auto 0; }
.archive-shortcuts__header, .archive-shortcuts__path { display: flex; align-items: center; flex-wrap: wrap; gap: .65rem; }
.archive-shortcuts__header { justify-content: space-between; margin-bottom: 1rem; }
.archive-shortcuts__header h2 { font-size: 1.2rem; font-weight: 700; }
.archive-shortcuts__path { margin-bottom: .75rem; font-size: .875rem; color: var(--archive-muted); }
.archive-shortcuts__path a, .archive-shortcuts__back { color: var(--archive-accent); text-decoration: underline; text-underline-offset: .2em; }
.archive-shortcuts__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: .9rem; padding: 0; margin: 0; list-style: none; }
.archive-shortcuts__card { display: flex; height: 100%; min-height: 6rem; align-items: center; gap: .8rem; padding: 1rem; border: 1px solid var(--archive-line); border-radius: 1rem; background: var(--archive-panel); color: var(--archive-text); text-decoration: none; }
.archive-shortcuts__card:hover, .archive-shortcuts__card:focus-visible { border-color: var(--archive-accent); background: var(--archive-raised); }
.archive-shortcuts a:focus-visible { outline: 2px solid var(--archive-accent); outline-offset: 3px; }
.archive-shortcuts__icon { display: grid; place-items: center; flex: none; width: 2.5rem; height: 2.5rem; border-radius: .7rem; background: var(--archive-raised); color: var(--archive-accent); font-size: 1.2rem; }
.archive-shortcuts__text { display: grid; flex: 1; min-width: 0; gap: .2rem; overflow-wrap: anywhere; }
.archive-shortcuts__text small { color: var(--archive-muted); }

@media (max-width: 640px) {
  .archive-home__hero {
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
  }

  .archive-home__art {
    grid-row: 1;
  }
}

.archive-home { padding:clamp(1.25rem, 3.5vw, 3rem); }
.archive-home__inner { max-width:76rem; margin:auto; }
.archive-header { display:flex; align-items:center; justify-content:space-between; gap:1rem; padding:0 .25rem 1.6rem; }
.archive-eyebrow { color:var(--archive-accent); font-size:.82rem; font-weight:700; }
.archive-header h1 { margin:.5rem 0 .2rem; font-size:clamp(1.45rem, 3vw, 2rem); }
.archive-header p { font-size:.9rem; }
.accent { color:var(--archive-accent); }
.archive-date { color:var(--archive-muted); font-size:.85rem; white-space:nowrap; }
.archive-overview { display:block; }
.overview-main { border:1px solid color-mix(in srgb, var(--archive-line) 35%, transparent); border-radius:1.25rem; background:var(--archive-panel); box-shadow:8px 10px 22px #0005, -5px -5px 15px #ffffff0a, inset 0 1px 0 #ffffff0a; }
.overview-main { position:relative; overflow:hidden; min-height:14rem; padding:clamp(1.3rem, 3vw, 2rem); }
.overview-badge { display:inline-block; padding:.3rem .7rem; border-radius:999px; background:var(--archive-raised); color:var(--archive-accent); font-size:.75rem; font-weight:700; }
.overview-main h2 { position:relative; margin:1rem 0 .5rem; font-size:clamp(1.15rem, 2vw, 1.5rem); font-weight:700; }
.overview-main p { position:relative; max-width:33rem; font-size:.9rem; }
.overview-illustration { position:absolute; left:2rem; bottom:1.2rem; width:clamp(5rem, 12vw, 9rem); color:var(--archive-accent); opacity:.17; pointer-events:none; }
.archive-shortcuts { max-width:none; margin:2.3rem 0 0; }
.archive-shortcuts__header { gap:1rem; margin-bottom:1rem; }
.archive-shortcuts__header h2 { font-size:1.2rem; }
.archive-shortcuts__header p { margin-top:.25rem; font-size:.8rem; }
.shortcut-count { color:var(--archive-muted); font-size:.8rem; }
.archive-shortcuts__grid { grid-template-columns:repeat(auto-fit, minmax(min(100%, 13rem), 1fr)); gap:1rem; }
.archive-shortcuts__card { display:flex; flex-direction:column; align-items:stretch; gap:1rem; min-height:9rem; padding:1.15rem; border-color:color-mix(in srgb, var(--archive-line) 30%, transparent); border-radius:1.15rem; box-shadow:7px 9px 18px #0006, -4px -4px 14px #ffffff0b, inset 0 1px 0 #ffffff0a; transition:transform .18s, box-shadow .18s, border-color .18s, background .18s; }
.archive-shortcuts__card:hover { transform:translateY(-3px); box-shadow:9px 13px 24px #0007, -5px -5px 16px #ffffff0d; }
.archive-shortcuts__top { display:flex; align-items:center; justify-content:space-between; }
.archive-shortcuts__icon { width:2.8rem; height:2.8rem; border-radius:.85rem; background:var(--archive-panel); box-shadow:inset 3px 3px 7px #0006, inset -3px -3px 7px #ffffff0c; }
.archive-shortcuts__icon svg { width:1.35rem; height:1.35rem; }
.archive-shortcuts__arrow { color:var(--archive-muted); font-size:1.2rem; }
.archive-shortcuts__text { flex:none; gap:.4rem; }
.archive-shortcuts__text strong { font-size:.95rem; }
.archive-shortcuts__text small { font-size:.76rem; }
:global(:root[data-theme="light"] .archive-home) { color-scheme:light; --archive-panel:var(--light-panel, #faf8ff); --archive-raised:color-mix(in srgb, var(--archive-color) 15%, white); --archive-line:color-mix(in srgb, var(--archive-color) 40%, #a2adbf); --archive-accent:color-mix(in srgb, var(--archive-color) 35%, #101825); --archive-muted:#45516a; --archive-text:#182440; }
:global(:root[data-theme="light"] .archive-home .overview-main), :global(:root[data-theme="light"] .archive-home .archive-shortcuts__card) { box-shadow:7px 9px 20px #26344924, -4px -4px 14px #ffffff90, inset 0 1px 0 #fff; }
:global(:root[data-theme="light"] .archive-home .archive-shortcuts__card:hover) { box-shadow:9px 13px 24px #26344930, -5px -5px 16px #ffffffa0; }
:global(:root[data-theme="light"] .archive-home .archive-shortcuts__icon) { box-shadow:inset 3px 3px 7px #26344920, inset -3px -3px 7px #ffffffc0; }
@media (max-width:700px) {
  .archive-header { align-items:flex-start; flex-direction:column; }
  .overview-illustration { opacity:.1; }
}
@media (prefers-reduced-motion:reduce) { .archive-shortcuts__card { transition:none; } }
</style>
