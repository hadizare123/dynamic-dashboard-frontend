<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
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
</script>

<template>
  <main class="archive-home" dir="rtl">
    <section class="archive-home__hero" aria-labelledby="archive-home-title">
      <div class="archive-home__content">
        <span class="archive-home__eyebrow">بایگانی اسناد</span>
        <h1 id="archive-home-title">به بایگانی خوش آمدید</h1>
        <p>برای شروع، فرم یا گروه موردنظر را از میانبرهای زیر انتخاب کنید.</p>
      </div>

      <div class="archive-home__art" aria-hidden="true">
        <svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" focusable="false">
          <rect class="archive-home__art-body" x="20" y="31" width="56" height="49" rx="8" />
          <rect class="archive-home__art-lid" x="16" y="19" width="64" height="18" rx="6" />
          <rect x="38" y="49" width="20" height="8" rx="3" />
          <path d="M30 68h36" opacity=".35" />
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
      <header v-if="group" class="archive-shortcuts__header">
        <h2 id="archive-shortcuts-title">{{ group.label }}</h2>
        <RouterLink :to="backTo" class="archive-shortcuts__back">بازگشت</RouterLink>
      </header>
      <p v-if="selectedGroup.missing" role="status">این گروه در منوی فعلی شما در دسترس نیست.</p>
      <p v-if="!selectedGroup.items.length" role="status">هنوز فرمی در منوی شما در دسترس نیست.</p>
      <ul v-else class="archive-shortcuts__grid">
        <li v-for="item in selectedGroup.items" :key="item.key">
          <RouterLink :to="item.to" class="archive-shortcuts__card">
            <span class="archive-shortcuts__icon" aria-hidden="true">{{ item.icon || (item.kind === 'group' ? '▦' : '▤') }}</span>
            <span class="archive-shortcuts__text">
              <strong>{{ item.label }}</strong>
              <small>{{ item.kind === 'group' ? 'مشاهدهٔ زیرمنوها' : '' }}</small>
            </span>
          </RouterLink>
        </li>
      </ul>
    </section>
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

:root[data-theme="light"] .app-shell:not(.systems-shell) .archive-home {
  /* Render the light palette directly, without the parent shell's legacy inversion. */
  filter: invert(1) hue-rotate(180deg);
  color-scheme: light;
  --archive-panel: var(--light-panel, #faf8ff);
  --archive-raised: color-mix(in srgb, var(--archive-color) 15%, white);
  --archive-line: color-mix(in srgb, var(--archive-color) 40%, #a2adbf);
  --archive-accent: color-mix(in srgb, var(--archive-color) 35%, #101825);
  --archive-muted: #45516a;
  --archive-text: #182440;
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
</style>
