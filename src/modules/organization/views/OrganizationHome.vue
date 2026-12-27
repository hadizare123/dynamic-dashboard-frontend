<script setup>
import { sessionUser } from '../../../api/authApi'

const today = new Intl.DateTimeFormat('fa-IR', {
  weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
}).format(new Date())
</script>

<template>
  <main class="organization-home" dir="rtl">
    <div class="home-inner">
      <header class="home-header">
        <div>
          <span class="eyebrow">سامانهٔ چارت سازمانی</span>
          <h1>سلام<span v-if="sessionUser?.username">، {{ sessionUser.username }}</span> <span class="accent">!</span></h1>
          <p>به فضای کاری چارت سازمانی خوش آمدید.</p>
        </div>
        <time>{{ today }}</time>
      </header>

      <section class="overview" aria-labelledby="organization-overview-title">
        <span class="badge">فضای کاری شما</span>
        <h2 id="organization-overview-title">ساختار سازمان، در یک نگاه</h2>
        <p>واحدها، پست‌ها و ارتباط آن‌ها را در چارت سازمانی مشاهده و جست‌وجو کنید.</p>
        <svg class="illustration" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="43" y="10" width="34" height="26" rx="5" />
          <rect x="10" y="78" width="32" height="26" rx="5" />
          <rect x="78" y="78" width="32" height="26" rx="5" />
          <path d="M60 36v22M26 78V58h68v20" />
        </svg>
      </section>

      <section class="shortcuts" aria-labelledby="organization-shortcuts-title">
        <h2 id="organization-shortcuts-title">دسترسی سریع</h2>
        <p>بخش موردنظر خود را انتخاب کنید.</p>
        <RouterLink :to="{ name: 'portal-organization-chart' }" class="shortcut">
          <span class="shortcut-top">
            <span class="shortcut-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2h6v5H9zM2 17h6v5H2zm14 0h6v5h-6zM12 7v5m-7 5v-5h14v5" /></svg>
            </span>
            <span aria-hidden="true">←</span>
          </span>
          <strong>چارت سازمانی</strong>
          <small>مشاهدهٔ ساختار و جست‌وجوی افراد و واحدها</small>
        </RouterLink>
      </section>
    </div>
  </main>
</template>

<style scoped>
.organization-home { --home-color:var(--system-color, #a855f7); --home-panel:var(--skin-panel, #262132); --home-raised:var(--skin-raised, #332741); --home-line:var(--skin-line, #625176); --home-accent:var(--skin-accent, #e0cbff); --home-muted:var(--skin-muted, #d0c7dc); --home-text:#f4f1f8; min-height:100dvh; padding:clamp(1.25rem, 3.5vw, 3rem); color:var(--home-text); }
.home-inner { max-width:76rem; margin:auto; }
.home-header { display:flex; align-items:center; justify-content:space-between; gap:1rem; padding:0 .25rem 1.6rem; }
.eyebrow { color:var(--home-accent); font-size:.82rem; font-weight:700; }
.home-header h1 { margin:.5rem 0 .2rem; font-size:clamp(1.45rem, 3vw, 2rem); font-weight:700; }
.accent { color:var(--home-accent); }
.organization-home p, .home-header time { margin:0; color:var(--home-muted); line-height:1.9; font-size:.9rem; }
.home-header time { font-size:.85rem; white-space:nowrap; }
.overview, .shortcut { border:1px solid color-mix(in srgb, var(--home-line) 35%, transparent); background:var(--home-panel); box-shadow:8px 10px 22px #0005, -5px -5px 15px #ffffff0a, inset 0 1px 0 #ffffff0a; }
.overview { position:relative; overflow:hidden; min-height:14rem; padding:clamp(1.3rem, 3vw, 2rem); border-radius:1.25rem; }
.badge { display:inline-block; padding:.3rem .7rem; border-radius:999px; background:var(--home-raised); color:var(--home-accent); font-size:.75rem; font-weight:700; }
.overview h2 { position:relative; margin:1rem 0 .5rem; font-size:clamp(1.15rem, 2vw, 1.5rem); font-weight:700; }
.overview p { position:relative; max-width:33rem; }
.illustration { position:absolute; left:2rem; bottom:1.2rem; width:clamp(5rem, 12vw, 9rem); color:var(--home-accent); opacity:.17; pointer-events:none; }
.shortcuts { margin-top:2.3rem; }
.shortcuts h2 { font-size:1.2rem; font-weight:700; }
.shortcuts > p { margin:.25rem 0 1rem; font-size:.8rem; }
.shortcut { display:flex; flex-direction:column; gap:.4rem; width:min(100%, 16rem); min-height:9rem; padding:1.15rem; border-radius:1.15rem; color:var(--home-text); text-decoration:none; transition:transform .18s, box-shadow .18s, border-color .18s; }
.shortcut:hover { transform:translateY(-3px); border-color:var(--home-accent); }
.shortcut:focus-visible { outline:2px solid var(--home-accent); outline-offset:3px; }
.shortcut-top { display:flex; align-items:center; justify-content:space-between; margin-bottom:.6rem; color:var(--home-muted); }
.shortcut-icon { display:grid; place-items:center; width:2.8rem; height:2.8rem; border-radius:.85rem; color:var(--home-accent); box-shadow:inset 3px 3px 7px #0006, inset -3px -3px 7px #ffffff0c; }
.shortcut-icon svg { width:1.35rem; height:1.35rem; }
.shortcut strong { font-size:.95rem; }
.shortcut small { color:var(--home-muted); font-size:.76rem; }
:global(:root[data-theme="light"] .organization-home) { --home-panel:var(--light-panel, #faf8ff); --home-raised:color-mix(in srgb, var(--home-color) 15%, white); --home-line:color-mix(in srgb, var(--home-color) 40%, #a2adbf); --home-accent:color-mix(in srgb, var(--home-color) 35%, #101825); --home-muted:#45516a; --home-text:#182440; color-scheme:light; }
:global(:root[data-theme="light"] .organization-home :is(.overview, .shortcut)) { box-shadow:7px 9px 20px #26344924, -4px -4px 14px #ffffff90, inset 0 1px 0 #fff; }
:global(:root[data-theme="light"] .organization-home .shortcut-icon) { box-shadow:inset 3px 3px 7px #26344920, inset -3px -3px 7px #ffffffc0; }
@media (max-width:700px) { .home-header { align-items:flex-start; flex-direction:column; } .illustration { opacity:.1; } }
@media (prefers-reduced-motion:reduce) { .shortcut { transition:none; } }
</style>
