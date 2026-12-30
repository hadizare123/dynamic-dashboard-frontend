<script setup>
import { computed, nextTick, onMounted, onUnmounted, provide, reactive, ref } from 'vue'
import { layoutChart } from '../chartLayout'
import OrganizationBranch from '../components/OrganizationBranch.vue'
import OrganizationNodeForm from '../components/OrganizationNodeForm.vue'
import OrgPortrait from '../components/OrgPortrait.vue'
import { apiFetch, canOpen } from '../../../api/authApi'
import { buildChart, searchChart } from '../chartData'
import { appointmentStatus, businessDate, formatAppointmentDate } from '../appointmentDates'

const stage = ref(null), tree = ref(null), panel = ref(null), closeButton = ref(null)
const organization = ref(null), loadError = ref(''), loading = ref(true)
const addingNode = ref(null)
const canCreate = computed(() => canOpen('portal.organization_chart.create'))
const appointments = reactive({})
const post = ref(null), selectedId = ref(''), today = ref(businessDate())
const postAppointments = computed(() => (appointments[post.value?.id] ?? []).map((entry, index) =>
  entry.appointmentId ? entry : { ...entry, appointmentId: `legacy-${entry.id}-${index}` }))
const selected = computed(() => postAppointments.value.find(entry => entry.appointmentId === selectedId.value))
const selectedStatus = computed(() => selected.value ? appointmentStatus(selected.value, today.value) : null)
const groups = computed(() => {
  const buckets = { current: [], past: [], upcoming: [] }
  for (const entry of postAppointments.value) buckets[appointmentStatus(entry, today.value)].push(entry)
  buckets.past.sort((a, b) => b.endedOn.localeCompare(a.endedOn) || b.startedOn.localeCompare(a.startedOn))
  buckets.upcoming.sort((a, b) => a.startedOn.localeCompare(b.startedOn))
  return [
    { key: 'current', title: 'متصدیان فعلی', entries: buckets.current },
    { key: 'past', title: 'انتصاب‌های قبلی', entries: buckets.past },
    { key: 'upcoming', title: 'انتصاب‌های آینده', entries: buckets.upcoming },
  ]
})
const visibleGroups = computed(() => groups.value.filter(group => group.key !== 'upcoming' || group.entries.length))
const manualOpened = reactive(new Map())
const searchOpened = ref(new Map())
const layout = computed(() => organization.value
  ? layoutChart(organization.value, new Map([...searchOpened.value, ...manualOpened]))
  : { cards: [], connections: new Map(), path: '', width: 0, height: 0 })
const scale = ref(1), x = ref(0), y = ref(0)
const query = ref(''), searchInput = ref(null), resultsOpen = ref(false), activeMatch = ref(null)
const pageSize = 8, resultLimit = ref(pageSize)
const results = computed(() => searchChart(organization.value, query.value, resultLimit.value, appointments))
const trail = computed(() => new Set(activeMatch.value?.trail))
const targetId = computed(() => activeMatch.value?.trail.at(-1))
const targetCard = computed(() => targetId.value
  ? layout.value.cards.find(card => card.node.id === targetId.value)
  : null)
const highlightedPath = computed(() => activeMatch.value?.trail.slice(1)
  .map(id => layout.value.connections?.get(id)).filter(Boolean).join(' ') || '')
function onSearchBlur(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) resultsOpen.value = false
}
function dismissResults() {
  if (!resultsOpen.value) return
  searchInput.value?.focus({ preventScroll: true })
  resultsOpen.value = false
}
function onSearchInput() {
  resultLimit.value = pageSize
  if (!query.value.trim()) resetSearchRoute(true)
  resultsOpen.value = true
}
async function focusResults(event) {
  const form = event.currentTarget.form
  resultsOpen.value = true
  await nextTick()
  form.querySelector('.search-result')?.focus()
}
async function showMore(event) {
  const form = event.currentTarget.form, firstNew = results.value.matches.length
  resultLimit.value += pageSize
  await nextTick()
  form.querySelectorAll('.search-result')[firstNew]?.focus()
}
function centerOn(card) {
  if (!card || !stage.value) return
  const { clientWidth, clientHeight } = stage.value
  x.value = clientWidth / 2 - (card.x + 123) * scale.value
  y.value = clientHeight / 2 - (card.y + 41) * scale.value
}
function resetSearchRoute(recenter = false) {
  const previousTrail = activeMatch.value?.trail
  const hadTemporaryBranches = searchOpened.value.size > 0
  activeMatch.value = null
  searchOpened.value = new Map()
  if (recenter && hadTemporaryBranches) {
    centerOn(layout.value.cards.filter(card => previousTrail?.includes(card.node.id))
      .sort((a, b) => b.y - a.y)[0])
  }
}
function clearSearch() {
  query.value = ''
  resultLimit.value = pageSize
  resetSearchRoute(true)
  searchInput.value?.focus({ preventScroll: true })
  resultsOpen.value = false
}
function goToMatch(match) {
  if (!match || !stage.value) return
  const temporary = new Map(), effective = new Map(manualOpened)
  let nextLayout = layoutChart(organization.value, effective)
  // Only open ancestors of the result, never the result's own children.
  for (const id of match.trail.slice(0, -1)) {
    if (effective.has(id)) continue
    const item = nextLayout.cards.find(card => card.node.id === id)
    if (!item) return
    temporary.set(id, item.side)
    effective.set(id, item.side)
    nextLayout = layoutChart(organization.value, effective)
  }
  const card = nextLayout.cards.find(item => item.node.id === match.trail.at(-1))
  if (!card) return
  searchOpened.value = temporary
  activeMatch.value = match
  // Search may pan to the card, but it must preserve the current zoom.
  centerOn(card)
  searchInput.value?.focus({ preventScroll: true })
  resultsOpen.value = false
}
let drag, trigger, observer
let draggedBackground = false, pointerStartedInPanel = false
let previousWidth = 0, previousHeight = 0
function fitChart() {
  if (!stage.value) return
  const { clientWidth: w, clientHeight: h } = stage.value
  const { width, height } = layout.value
  if (!w || !h) return
  scale.value = Math.max(.1, Math.min(1, (w - 32) / width, (h - 32) / height))
  x.value = (w - width * scale.value) / 2
  y.value = (h - height * scale.value) / 2
}
function resize() {
  if (!stage.value) return
  const { clientWidth: w, clientHeight: h } = stage.value
  if (!w || !h) return
  if (!previousWidth) {
    fitChart()
  } else {
    x.value += (w - previousWidth) / 2
    y.value += (h - previousHeight) / 2
  }
  previousWidth = w
  previousHeight = h
}
function zoom(event) {
  if (!event.deltaY || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  const b = stage.value.getBoundingClientRect()
  const cx = event.clientX - b.left, cy = event.clientY - b.top
  const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? b.height : 1)
  const factor = Math.exp(-Math.max(-240, Math.min(240, pixels)) * .0015)
  const next = Math.max(.1, Math.min(2.5, scale.value * factor))
  x.value = cx + (x.value - cx) * next / scale.value
  y.value = cy + (y.value - cy) * next / scale.value
  scale.value = next
}
function start(e) {
  if (e.button !== 0 || !e.isPrimary || e.target.closest('button')) return
  drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, dx: e.clientX - x.value, dy: e.clientY - y.value }
  stage.value.setPointerCapture(e.pointerId)
}
function stop() { drag = null }
function move(e) {
  if (drag?.id !== e.pointerId) return
  if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 5) draggedBackground = true
  x.value = e.clientX - drag.dx
  y.value = e.clientY - drag.dy
}
function closeBranch(node) {
  if (!manualOpened.delete(node.id)) return
  node.children?.forEach(closeBranch)
}
function keepParentsOf(node) {
  const route = activeMatch.value?.trail
  const automatic = searchOpened.value
  if (!route || !automatic.size) return
  const parent = layout.value.cards.find(item => automatic.has(item.node.id)
    && item.node.children?.some(child => child.id === node.id))
  if (!parent) return
  const retained = new Map(automatic)
  // Keep branches explicitly opened by the user reachable after the search is cleared.
  for (const id of route.slice(0, route.indexOf(parent.node.id) + 1)) {
    if (retained.has(id)) manualOpened.set(id, retained.get(id))
    retained.delete(id)
  }
  searchOpened.value = retained
}
function toggle(item) {
  if (item.open) {
    closeBranch(item.node)
    if (item.node.id !== targetId.value && trail.value.has(item.node.id)) resetSearchRoute(true)
  } else {
    keepParentsOf(item.node)
    manualOpened.set(item.node.id, item.side)
  }
  const target = layout.value.cards.find(c => c.node.id === item.node.id)
  if (!target || !stage.value) return
  const s = scale.value, { clientWidth: w, clientHeight: h } = stage.value
  const cx = x.value + (target.x + 123) * s, top = y.value + target.y * s
  const width = layout.value.width * s
  // Pan only: never change the user's wheel zoom when the layout grows.
  if (width <= w - 24) x.value = (w - width) / 2
  else {
    const margin = Math.min(w / 2, (target.open ? 294 : 138) * s)
    x.value += Math.max(margin, Math.min(w - margin, cx)) - cx
    x.value = Math.max(w - width - 12, Math.min(12, x.value))
  }
  if (top < 6 || top + (target.open ? 248 : 100) * s > h) y.value = 20 - target.y * s
}
let addTrigger
function addNode(item, button) {
  addingNode.value = item
  addTrigger = button
}
function closeAddNode() {
  addingNode.value = null
  nextTick(() => addTrigger?.isConnected && addTrigger.focus({ preventScroll: true }))
}
async function nodeSaved(row) {
  const item = addingNode.value
  if (!item) return
  const child = buildChart([{ ...row, parent_id: null }])
  child.parentId = row.parent_id
  item.node.children.push(child)
  item.node.hasChildren = true
  keepParentsOf(item.node)
  manualOpened.set(item.node.id, item.side)
  closeAddNode()
  await nextTick()
  centerOn(layout.value.cards.find(card => card.node.id === child.id))
}
function reveal(e) {
  if (!e.target.matches('button:focus-visible')) return
  const b = stage.value.getBoundingClientRect(), r = e.target.getBoundingClientRect()
  if (r.left < b.left || r.right > b.right) x.value += b.left + b.width/2 - r.left - r.width/2
  if (r.top < b.top || r.bottom > b.bottom) y.value += b.top + b.height/2 - r.top - r.height/2
}
async function show(nodeOrPerson, buttonOrNode, legacyButton) {
  // Older cards passed (person, node, button); newer cards pass (node, button).
  const node = legacyButton ? buttonOrNode : nodeOrPerson
  const button = legacyButton ?? buttonOrNode
  if (!node || node.id == null) return
  today.value = businessDate()
  post.value = node
  const current = groups.value[0].entries
  const match = node.id === targetId.value ? activeMatch.value : null
  const matching = match && postAppointments.value.find(entry => match.appointmentId
    ? entry.appointmentId === match.appointmentId : entry.id === match.staffId)
  selectedId.value = (matching ?? current.find(entry => entry.kind === 'اصلی') ?? current[0])?.appointmentId ?? ''
  trigger = button
  await nextTick()
  if (!panel.value) return
  panel.value.scrollTop = 0
  closeButton.value?.focus({ preventScroll: true })
}
function closePanel(restoreFocus = true) {
  post.value = null
  selectedId.value = ''
  if (restoreFocus && trigger?.isConnected) trigger.focus({ preventScroll: true })
  trigger = null
}
function rememberPointerStart(event) {
  if (!event.isPrimary) return
  draggedBackground = false
  pointerStartedInPanel = !!panel.value && event.composedPath().includes(panel.value)
}
function onOutsideClick(event) {
  if (!post.value || !panel.value) return
  if (event.detail > 0 && (draggedBackground || pointerStartedInPanel)) return
  const path = event.composedPath()
  if (path.includes(panel.value) || path.includes(trigger)) return
  closePanel(false)
}
function onEscape(event) {
  if (event.key !== 'Escape' || event.defaultPrevented || !post.value) return
  event.preventDefault()
  closePanel()
}
provide('organizationCards', { toggle, show, addNode, canCreate, today, appointments })
async function loadAppointments() {
  const response = await apiFetch('/api/organization/chart/appointments')
  if (!response.ok) throw new Error('دریافت انتصابات چارت سازمانی انجام نشد.')
  const rows = await response.json()
  for (const key of Object.keys(appointments)) delete appointments[key]
  for (const row of rows) {
    const key = String(row.postId)
    if (!appointments[key]) appointments[key] = []
    appointments[key].push(row)
  }
}
onMounted(async () => {
  observer = new ResizeObserver(resize)
  observer.observe(stage.value)
  window.addEventListener('keydown', onEscape)
  document.addEventListener('pointerdown', rememberPointerStart, true)
  document.addEventListener('click', onOutsideClick)
  try {
    const [response] = await Promise.all([
      apiFetch('/api/organization/chart'),
      loadAppointments(),
    ])
    if (!response.ok) throw new Error('دریافت چارت سازمانی انجام نشد.')
    organization.value = buildChart(await response.json())
    if (organization.value) manualOpened.set(organization.value.id, 1)
    await nextTick()
    fitChart()
  } catch (error) {
    loadError.value = error.message || 'دریافت چارت سازمانی انجام نشد.'
  } finally {
    loading.value = false
  }
})
onUnmounted(() => {
  observer?.disconnect()
  window.removeEventListener('keydown', onEscape)
  document.removeEventListener('pointerdown', rememberPointerStart, true)
  document.removeEventListener('click', onOutsideClick)
})
</script>
<template>
  <main class="org-page" dir="rtl">
    <section class="board" aria-label="چارت سازمانی پنج‌سطحی">
      <header class="bar">
        <h1>چارت سازمانی</h1>
        <form class="org-search" role="search" aria-label="جست‌وجوی کد، پست و واحد سازمانی"
          @submit.prevent="goToMatch(results.matches[0])" @focusout="onSearchBlur" @keydown.esc.stop="dismissResults">
          <div class="search-field">
            <button type="submit" class="submit-search" aria-label="رفتن به اولین نتیجه">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
            </button>
            <input ref="searchInput" v-model="query" type="text" aria-label="کد یا نام پست و واحد سازمانی"
              placeholder="کد یا نام پست و واحد سازمانی…" autocomplete="off" enterkeyhint="search"
              @focus="resultsOpen = true" @click="resultsOpen = true" @input="onSearchInput" @keydown.down.prevent="focusResults">
            <button v-if="query || activeMatch" type="button" class="clear-search" aria-label="پاک کردن جست‌وجو و هایلایت" @click="clearSearch">×</button>
          </div>
          <div v-if="resultsOpen && query.trim()" class="search-popup">
            <p role="status">
              <template v-if="!results.count">پست یا واحدی با این عبارت پیدا نشد.</template>
              <template v-else-if="results.count > results.matches.length">{{ results.matches.length.toLocaleString('fa-IR') }} نتیجه از {{ results.count.toLocaleString('fa-IR') }}</template>
              <template v-else>{{ results.count.toLocaleString('fa-IR') }} نتیجه · برای رفتن به اولین نتیجه Enter بزنید.</template>
            </p>
            <ul v-if="results.matches.length">
              <li v-for="match in results.matches" :key="match.appointmentId ?? `unit:${match.path}`">
                <button type="button" class="search-result" :class="{ 'unit-result': match.kind === 'unit' }" @click="goToMatch(match)">
                  <strong>{{ match.name }}</strong>
                  <small v-if="match.code">کد: <bdi>{{ match.code }}</bdi></small>
                  <small v-if="match.kind === 'unit'" class="unit-result-label">واحد سازمانی · نمایش نود واحد در چارت</small>
                  <template v-else>
                    <small>پست: {{ match.title }}</small>
                    <small v-if="match.unitName">واحد: {{ match.unitName }}</small>
                  </template>
                </button>
              </li>
            </ul>
            <button v-if="results.count > results.matches.length" type="button" class="more-results" @click="showMore">نمایش نتایج بیشتر</button>
          </div>
          <span class="search-announcement" role="status">{{ activeMatch ? `مسیر ${activeMatch.name} در چارت برجسته شد.` : '' }}</span>
        </form>
        <div class="tools">
          <span>زوم: {{ Math.round(scale * 100).toLocaleString('fa-IR') }}٪</span>
          <button type="button" class="fit-chart" @click="fitChart">نمای کلی شاخه‌های باز</button>
        </div>
      </header>
      <p id="org-stage-help" class="visually-hidden">کارت: مشخصات · مثلث: باز و بسته کردن شاخه · مثبت: افزودن زیرمجموعه · چرخ موس: زوم · کشیدن زمینه: جابه‌جایی</p>
      <div ref="stage" class="stage" aria-describedby="org-stage-help" @wheel="zoom"
        @pointerdown="start" @pointermove="move" @lostpointercapture="stop" @focusin="reveal">
        <p v-if="loading || loadError || !organization" role="status" style="padding: 20px; text-align: center">
          {{ loading ? 'در حال دریافت چارت…' : loadError || 'چارت سازمانی ثبت نشده است.' }}
        </p>
        <div ref="tree" class="tree" :style="{ width: `${layout.width}px`, height: `${layout.height}px`, transform: `translate(${x}px, ${y}px) scale(${scale})` }">
          <svg class="wires" :width="layout.width" :height="layout.height" aria-hidden="true">
            <path :d="layout.path" fill="none" stroke="#c4ddeb" stroke-width="3" stroke-linecap="round" />
            <path v-if="highlightedPath" class="highlighted-path" :d="highlightedPath" fill="none"
              stroke-width="7" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <ul class="cards">
            <OrganizationBranch v-for="item in layout.cards" :key="item.node.id" :item="item"
              :on-path="trail.has(item.node.id)" :search-target="targetId === item.node.id" />
          </ul>
          <div v-if="targetCard" class="org-search-card-halo" aria-hidden="true"
            :class="{ 'halo-with-switch': targetCard.node.hasChildren ?? !!targetCard.node.children?.length, 'halo-unit': targetCard.node.kind === 'unit' }"
            :data-highlight-for="targetCard.node.id"
            :style="{ left: `${targetCard.x}px`, top: `${targetCard.y}px`, '--halo-inverse-zoom': 1 / scale }" />
        </div>
      </div>
    </section>
    <Teleport to="body">
    <OrganizationNodeForm v-if="addingNode" :parent="addingNode.node" @cancel="closeAddNode" @saved="nodeSaved" />
    <aside v-if="post" ref="panel" class="org-appointment-panel" dir="rtl" role="dialog"
      aria-labelledby="org-post-title">
      <article class="post-content">
        <button ref="closeButton" type="button" aria-label="بستن" class="dismiss" @click="closePanel()">×</button>
        <header class="post-header">
          <span>{{ post.kind === 'unit' ? 'واحد سازمانی' : 'مشخصات و سوابق انتصاب' }}</span>
          <h2 id="org-post-title">{{ post.title }}</h2>
          <p v-if="post.code" class="post-unit">کد: <bdi>{{ post.code }}</bdi></p>
          <p v-if="post.kind !== 'unit' && post.unitName" class="post-unit">واحد سازمانی: {{ post.unitName }}</p>
        </header>
        <p v-if="post.kind === 'unit' && post.hasChildren" class="post-unit">برای نمایش زیرمجموعه‌ها، دکمهٔ + همین واحد را در چارت بزنید.</p>
        <template v-if="post.kind !== 'unit'">
        <section v-for="group in visibleGroups" :key="group.key" class="appointment-group" :class="group.key"
          :aria-labelledby="`org-appointments-${group.key}`">
          <h3 :id="`org-appointments-${group.key}`">{{ group.title }} <span>{{ group.entries.length.toLocaleString('fa-IR') }}</span></h3>
          <p v-if="!group.entries.length" class="appointments-empty">{{ group.key === 'current' ? 'این پست متصدی فعلی ندارد.' : 'سابقه‌ای ثبت نشده است.' }}</p>
          <ul v-else class="appointment-list">
            <li v-for="entry in group.entries" :key="entry.appointmentId" class="appointment-item">
              <button type="button" class="appointment-row" :aria-expanded="selectedId === entry.appointmentId"
                @click="selectedId = selectedId === entry.appointmentId ? '' : entry.appointmentId">
                <OrgPortrait :person="entry" class="appointment-photo" />
                <span class="appointment-info">
                  <strong>{{ entry.name }}</strong>
                  <small v-if="entry.kind">{{ entry.kind }}</small>
                </span>
                <span class="appointment-dates">
                  <span>از تاریخ <time v-if="entry.startedOn" :datetime="entry.startedOn">{{ formatAppointmentDate(entry.startedOn) }}</time><b v-else>ثبت نشده</b></span>
                  <span>تا تاریخ <time v-if="entry.endedOn" :datetime="entry.endedOn">{{ formatAppointmentDate(entry.endedOn) }}</time><b v-else>بدون تاریخ پایان</b></span>
                </span>
              </button>
              <div v-if="selected?.appointmentId === entry.appointmentId" class="appointment-details">
                <div class="contact">
                  <span>کد پرسنلی <bdi>{{ selected.id }}</bdi></span>
                  <span v-if="selected.extension">داخلی <bdi>{{ selected.extension }}</bdi></span>
                  <bdi v-if="selected.email">{{ selected.email }}</bdi>
                </div>
                <div v-if="selectedStatus === 'current' && (selected.email || selected.extension)" class="actions">
                  <a v-if="selected.email" class="mail" :href="`mailto:${selected.email}`">ایمیل</a>
                  <a v-if="selected.extension" class="call" :href="`tel:${selected.extension}`">تماس</a>
                </div>
              </div>
            </li>
          </ul>
        </section>
        </template>
      </article>
    </aside>
    </Teleport>
  </main>
</template>
<style scoped>
.org-page { display:flex; flex:1 1 0%; min-width:0; min-height:0; container-type:inline-size; }
.board { display:flex; flex:1 1 0%; flex-direction:column; min-width:0; min-height:0; background:#0e1d30; color:#f6faff; overflow:hidden; isolation:isolate; }
.visually-hidden,.search-announcement { position:absolute; width:1px; height:1px; margin:0; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
.bar,.tools,.actions,.contact,.actions a { display:flex; align-items:center; gap:10px; }
.bar { flex:none; justify-content:space-between; flex-wrap:wrap; padding:12px 18px; border-bottom:1px solid #ffffff18; }
.bar h1 { margin:0; font-size:18px; font-weight:750; color:white; }
.tools { font-size:13px; gap:6px; }
.fit-chart { padding:5px 8px; border:1px solid #52718a; border-radius:7px; background:#182e46; color:#f6faff; font:inherit; cursor:pointer; }
.fit-chart:hover,.fit-chart:focus-visible { background:#254664; }
.org-search { position:relative; z-index:2; flex:0 1 370px; min-width:0; margin:0; }
.search-field { display:flex; align-items:center; gap:8px; min-height:42px; padding:0 10px; border:1px solid #52718a; border-radius:10px; background:#182e46; }
.search-field:focus-within { border-color:#7edccb; }
.submit-search { display:grid; place-items:center; width:27px; height:32px; padding:0; border:0; border-radius:6px; background:none; cursor:pointer; }
.submit-search:hover { background:#233f5b; }
.submit-search svg { width:18px; fill:none; stroke:#b4cce0; stroke-width:1.8; stroke-linecap:round; }
.search-field input { flex:1; min-width:0; padding:8px 0; border:0; outline:0; color:#f6faff; background:none; font:inherit; font-size:14px; }
.search-field input::placeholder { color:#b4cce0; }
.clear-search,.search-result { cursor:pointer; font:inherit; }
.clear-search { width:32px; height:32px; padding:0; border:0; border-radius:6px; color:#f6faff; background:#233f5b; font-size:20px; line-height:1; }
.search-popup { position:absolute; inset-inline:0; top:calc(100% + 6px); max-height:min(350px,44vh); overflow:auto; overscroll-behavior:contain; padding:6px; color:#f6faff; background:#172c42; border:1px solid #52718a; border-radius:12px; box-shadow:0 12px 28px #0005; }
.search-popup p { margin:3px 6px 7px; color:#c3d7eb; font-size:12px; }
.search-popup ul { margin:0; padding:0; list-style:none; }
.search-result { display:block; width:100%; padding:7px 9px; border:0; border-radius:7px; text-align:start; color:inherit; background:none; }
.search-result:hover,.search-result:focus-visible { background:#254664; }
.more-results { display:block; width:100%; padding:8px; margin-top:5px; border:0; border-radius:7px; background:#233f5b; color:inherit; font:inherit; cursor:pointer; }
.search-result strong,.search-result small { display:block; }
.search-result small { font-size:12px; color:#c3d7eb; }
.unit-result .unit-result-label { color:#ffdd93; }
.highlighted-path { stroke:#58b9ff; filter:drop-shadow(0 0 4px #2196ff9c); }
/* Keep the halo behind the controls and leave a gap around the branch switch. */
.org-search-card-halo {
  position:absolute; z-index:1; pointer-events:none; box-sizing:border-box;
  width:246px; height:82px; border-radius:15px;
  box-shadow:0 0 0 calc(3px * var(--halo-inverse-zoom)) #70d0ff,
    0 0 calc(15px * var(--halo-inverse-zoom)) calc(6px * var(--halo-inverse-zoom)) #259affbf,
    inset 0 0 0 calc(1px * var(--halo-inverse-zoom)) #58b9ff;
}
.org-search-card-halo.halo-unit { border-radius:7px; }
.org-search-card-halo.halo-with-switch { mask-image:radial-gradient(circle at 50% 100%, transparent 17px, #000 19px); }
@media (prefers-reduced-motion:no-preference) {
  .org-search-card-halo { transition:left .38s ease,top .38s ease; }
}
@container (max-width:625px) { .org-search { order:1; flex-basis:100%; } }
.wires,.cards { position:absolute; inset:0; padding:0; margin:0; }
.cards { z-index:2; }
.wires { pointer-events:none; }
.dismiss { font-family:inherit; cursor:pointer; min-width:36px; height:36px; padding:0; border:0; }
.stage { flex:1 1 0%; min-height:0; position:relative; z-index:0; overflow:clip; touch-action:none; user-select:none; cursor:grab; background:radial-gradient(#b2cee518 1px,transparent 1px) 0 0 / 22px 22px, radial-gradient(ellipse at top,#203c55,#101f34 80%); }
.stage:active { cursor:grabbing; }
:global(:root[data-theme="light"] .org-page .board) { background:var(--light-panel, #f7f9fd); color:#182b42; }
:global(:root[data-theme="light"] .org-page .bar) { border-color:#a4b7c9; }
:global(:root[data-theme="light"] .org-page .bar h1) { color:#182b42; }
:global(:root[data-theme="light"] .org-page :is(.fit-chart, .search-field, .search-popup, .clear-search, .more-results)) { background:var(--light-panel, #fff); border-color:#9aafc4; color:#182b42; }
:global(:root[data-theme="light"] .org-page :is(.search-field input, .search-popup p, .search-result small)) { color:#334e68; }
:global(:root[data-theme="light"] .org-page .search-field input::placeholder) { color:#536b82; }
:global(:root[data-theme="light"] .org-page .submit-search svg) { stroke:#334e68; }
:global(:root[data-theme="light"] .org-page :is(.search-result:hover, .search-result:focus-visible, .fit-chart:hover, .fit-chart:focus-visible, .submit-search:hover)) { background:#dce8f3; }
:global(:root[data-theme="light"] .org-page .unit-result .unit-result-label) { color:#805600; }
:global(:root[data-theme="light"] .org-page .stage) { background:radial-gradient(#54769035 1px,transparent 1px) 0 0 / 22px 22px, var(--page-background); }
:global(:root[data-theme="light"] .org-page .wires path:not(.highlighted-path)) { stroke:#607d96; }
.tree { position:absolute; top:0; left:0; width:max-content; margin:0; padding:0; transform-origin:0 0; }
.org-appointment-panel { position:fixed; z-index:200; inset:0; margin:auto; box-sizing:border-box; height:fit-content; max-height:calc(100vh - 48px); max-height:calc(100dvh - 48px); width:min(480px,calc(100% - 28px)); overflow:auto; overscroll-behavior:contain; background:#fff; border:1px solid #dce8f4; border-radius:16px; color:#14283d; box-shadow:0 12px 32px #02071238; text-align:start; }
.post-content { padding:clamp(13px,4vw,20px); }
.post-header { padding-inline-end:42px; padding-bottom:13px; border-bottom:1px solid #e4edf6; }
.post-header > span { color:#315b87; font-size:13px; font-weight:700; }
.post-unit { margin:4px 0 0; color:#315b87; font-size:13px; }
.post-header h2 { margin:4px 0 0; color:#14283d; font-size:clamp(17px,4vw,23px); line-height:1.55; }
.org-appointment-panel .dismiss { position:absolute; inset-inline-end:14px; top:14px; z-index:1; background:#f0f5fa; color:#415972; font-size:23px; border-radius:50%; }
.appointment-group { margin-top:15px; }
.appointment-group h3 { margin:0 0 7px; font-size:15px; font-weight:750; }
.appointment-group h3 span { margin-inline-start:3px; padding:2px 7px; border-radius:100px; color:#415972; background:#edf3fa; font-size:12px; }
.appointment-group.current h3 span { color:#116653; background:#dff5ef; }
.appointments-empty { margin:0; padding:8px 12px; border:1px dashed #d4e2ee; border-radius:9px; color:#506780; font-size:13px; }
.appointment-list { display:grid; gap:7px; list-style:none; padding:0; margin:0; }
.appointment-item { overflow:hidden; border:1px solid #dce8f4; border-radius:11px; background:#f8fafd; }
.current .appointment-item { background:#f3fbf9; border-color:#d2e9e3; }
.appointment-row { display:grid; grid-template-columns:38px minmax(0,1fr) auto; align-items:center; gap:9px; border:0; padding:8px 10px; width:100%; box-sizing:border-box; text-align:start; color:inherit; background:none; cursor:pointer; font:inherit; }
.appointment-row:hover,.appointment-row[aria-expanded='true'] { background:#e8f2fc; }
.appointment-row:focus-visible { outline:2px solid #2675c5; outline-offset:-3px; }
.appointment-photo { width:38px; }
.appointment-info { min-width:0; overflow-wrap:anywhere; }
.appointment-info strong,.appointment-info small { display:block; line-height:1.55; }
.appointment-info strong { font-size:14px; }
.appointment-info small { color:#506780; font-size:12px; }
.appointment-dates { display:grid; justify-items:start; gap:1px; color:#465e76; font-size:12px; }
.appointment-dates time,.appointment-dates b { font-weight:650; white-space:nowrap; color:#254967; }
.appointment-details { padding:7px 10px; border-top:1px solid #dde9f4; background:#fff; }
.contact { margin:0; color:#34506b; font-size:12px; flex-wrap:wrap; overflow-wrap:anywhere; }
.actions { margin-top:7px; flex-wrap:wrap; }
.actions a { justify-content:center; font-weight:700; text-decoration:none; border-radius:20px; padding:4px 11px; font-size:12px; }
.mail { color:#006593; background:#e0f4ff; }
.call { color:#006a50; background:#d8f9ee; }
.mail:hover,.mail:focus-visible { background:#0076a6; color:white; }
.call:hover,.call:focus-visible { background:#007958; color:white; }
@media (max-width:640px) {
  .org-appointment-panel { width:calc(100% - 24px); max-height:48vh; max-height:48dvh; }
}
@media (max-width:440px) {
  .appointment-row { grid-template-columns:32px minmax(0,1fr); }
  .appointment-photo { width:32px; }
  .appointment-dates { grid-column:2; grid-template-columns:repeat(auto-fit,minmax(90px,1fr)); column-gap:8px; }
}
</style>
