<script setup>
import { apiFetch as fetch } from '../api/authApi'
import { computed, onMounted, ref } from 'vue'
import WidgetThumbnail from '../components/dashboard/WidgetThumbnail.vue'
import { useRoute } from 'vue-router'
const route = useRoute()

const catalog = ref([]), designs = ref([]), tiles = ref([]), original = ref([])
const dashboard = ref(null), title = ref(''), selected = ref(null)
const savedState = ref(''), switchDialog = ref(null), pendingDashboard = ref(null)
const state = () => JSON.stringify({ title: title.value, tiles: tiles.value })
const dirty = computed(() => savedState.value !== state())
function requestSwitch(id) {
  if (busy.value || id === dashboard.value && id !== null) return
  if (dirty.value) {
    pendingDashboard.value = id
    switchDialog.value.showModal()
  } else {
    dashboard.value = id
    openDesign()
  }
}
function discardAndSwitch() {
  dashboard.value = pendingDashboard.value
  openDesign()
  switchDialog.value.close()
}
const error = ref(''), message = ref(''), busy = ref(true), extraRows = ref(0)
const start = ref(null), end = ref(null)
const menuOpen = ref(true), search = ref(''), typeFilter = ref('')
const filteredPool = computed(() => pool.value.filter(widget =>
  widget.widgetTitle.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase()) &&
  (!typeFilter.value || widget.widgetType === typeFilter.value)))
const widgetById = id => catalog.value.find(widget => widget.widgetId === id)
function selectWidget(id) {
  selected.value = id
  menuOpen.value = false
  start.value = end.value = null
}
const pool = computed(() => catalog.value.filter(widget =>
  !tiles.value.some(tile => tile.id === widget.widgetId)))
const rowCount = computed(() => Math.max(8, ...tiles.value.map(tile => tile.y + tile.height + 1)) + extraRows.value)
const rectangle = computed(() => start.value && end.value ? {
  x: Math.min(start.value.x, end.value.x), y: Math.min(start.value.y, end.value.y),
  width: Math.abs(start.value.x - end.value.x) + 1, height: Math.abs(start.value.y - end.value.y) + 1
} : null)
const position = tile => ({ gridColumn: (tile.x + 1) + ' / span ' + tile.width, gridRow: (tile.y + 1) + ' / span ' + tile.height })
const name = id => catalog.value.find(widget => widget.widgetId === id)?.widgetTitle
async function request(path, options) {
  const response = await fetch('/api/admin/dashboard/' + path, options)
  const body = await response.json()
  if (!response.ok) throw new Error(typeof body.detail === 'string' ? body.detail : 'درخواست انجام نشد.')
  return body
}
function openDesign() {
  title.value = designs.value.find(item => item.dashboard_id === dashboard.value)?.title ?? ''
  tiles.value = dashboard.value == null ? [] : catalog.value.flatMap(widget =>
    (widget.placements ?? []).filter(placement => placement.dashboardId === dashboard.value)
      .map(placement => ({ id: widget.widgetId, x: placement.gridPosX, y: placement.gridPosY, width: placement.gridWidth, height: placement.gridHeight })))
  original.value = tiles.value.map(tile => tile.id)
  selected.value = null
  start.value = end.value = null
  extraRows.value = 0
  message.value = error.value = ''
  savedState.value = state()
}
async function load() {
  const [widgets, dashboards] = await Promise.all([request('widgets'), request('widgets/dashboards')])
  catalog.value = widgets
  designs.value = dashboards.filter(item => item.layout_type === 'ADVANCED')
  openDesign()
}
onMounted(async () => {
  try {
    await load()
    if (route.query.dashboard != null) {
      const id = Number(route.query.dashboard)
      if (!designs.value.some(item => item.dashboard_id === id)) {
        error.value = 'داشبورد انتخاب‌شده برای طراحی پیشرفته پیدا نشد.'
      } else {
        dashboard.value = id
        openDesign()
      }
    }
  } catch (exception) { error.value = exception.message }
  finally { busy.value = false }
})
function cell(event) {
  const bounds = event.currentTarget.getBoundingClientRect()
  return { x: Math.min(11, Math.max(0, Math.floor((event.clientX - bounds.left) * 12 / bounds.width))),
    y: Math.min(rowCount.value - 1, Math.max(0, Math.floor((event.clientY - bounds.top) / 48))) }
}
function place(id, area) {
  if (!id || !area) return
  const conflict = tiles.value.some(tile => tile.id !== id && tile.x < area.x + area.width &&
    area.x < tile.x + tile.width && tile.y < area.y + area.height && area.y < tile.y + tile.height)
  if (conflict) { error.value = 'این محدوده با ویجت دیگری تداخل دارد.'; return }
  tiles.value = [...tiles.value.filter(tile => tile.id !== id), { id, ...area }]
  selected.value = null
  message.value = error.value = ''
}
function begin(event) {
  if (event.button !== 0 || !selected.value || busy.value) return
  event.currentTarget.setPointerCapture(event.pointerId)
  start.value = end.value = cell(event)
}
function finish(event) {
  if (!start.value) return
  end.value = cell(event)
  place(selected.value, rectangle.value)
  start.value = end.value = null
}
function drop(event) {
  const widget = pool.value.find(item => String(item.widgetId) === event.dataTransfer.getData('text/plain'))
  if (!widget || busy.value) return
  const spot = cell(event)
  const width = Math.min(12, Math.max(1, widget.gridWidth || 4))
  place(widget.widgetId, { ...spot, x: Math.min(spot.x, 12 - width), width, height: Math.max(1, widget.gridHeight || 3) })
}
async function save() {
  if (busy.value || !title.value.trim()) return
  busy.value = true
  message.value = error.value = ''
  try {
    const result = await request('design', { method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({dashboard_id:dashboard.value, title:title.value, tiles:tiles.value, original_ids:original.value}) })
    dashboard.value = result.dashboardId
    await load()
    message.value = 'چیدمان ذخیره شد.'
  } catch (exception) { error.value = exception.message } finally { busy.value = false }
}
</script>

<template>
  <main dir="rtl" class="min-w-0 flex-1 p-5 text-gray-100 space-y-4">
    <header class="design-header">
      <div class="header-top">
        <div>
          <h1 class="text-xl font-bold">طراحی پیشرفته</h1>
          <p class="mt-1 text-sm text-gray-400">داشبورد خود را انتخاب کنید یا یک طرح جدید بسازید.</p>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <span role="status" class="save-status" :class="{ changed: dirty }">
            {{ busy ? 'در حال پردازش…' : dirty ? 'تغییرات ذخیره نشده' : dashboard ? 'ذخیره شده' : 'طرح جدید' }}
          </span>
          <router-link v-if="dashboard" :to="'/dashboard/' + dashboard" target="_blank" rel="noopener" class="preview-link" title="نمایش آخرین نسخهٔ ذخیره‌شده">مشاهده داشبورد ↗</router-link>
          <button data-action="create" type="button" class="save-button" :disabled="busy || !title.trim() || (!dirty && !!dashboard)" @click="save">
            {{ busy ? 'لطفاً صبر کنید…' : dashboard ? 'ذخیره تغییرات' : 'ایجاد داشبورد' }}
          </button>
        </div>
      </div>
      <div class="header-fields">
        <label class="header-field">
          <span>داشبوردهای ذخیره‌شده</span>
          <select :disabled="busy" :value="dashboard ?? ''" @change="requestSwitch(Number($event.target.value)); $event.target.value = dashboard ?? ''">
            <option value="" disabled>{{ designs.length ? 'انتخاب داشبورد…' : 'هنوز داشبورد پیشرفته‌ای ندارید' }}</option>
            <option v-for="item in designs" :key="item.dashboard_id" :value="item.dashboard_id">{{ item.title }}</option>
          </select>
        </label>
        <button data-action="create" type="button" class="new-button" :disabled="busy" @click="requestSwitch(null)">＋ داشبورد جدید</button>
        <label class="header-field title-field">
          <span>نام داشبورد <span class="text-rose-300">*</span></span>
          <input v-model="title" :disabled="busy" maxlength="100" placeholder="مثلاً: گزارش فروش ماهانه" required />
        </label>
      </div>
      <p v-if="message" role="status" class="mt-3 text-sm text-emerald-300">{{ message }}</p>
      <p v-if="error" role="alert" class="mt-3 text-sm text-rose-300">{{ error }}</p>
    </header>
    <fieldset :disabled="busy" class="space-y-4">
      <p>یک ویجت را انتخاب کنید و روی شبکه از یک گوشه تا گوشهٔ دیگر بکشید؛ یا ویجت را مستقیماً روی شبکه رها کنید.</p>
      <div class="flex flex-wrap items-center gap-3">
        <button data-action="create" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">＋ افزودن ویجت</button>
        <span>{{ tiles.length }} ویجت روی بوم · شبکهٔ ۱۲ ستونه</span>
        <span v-if="selected" role="status" class="text-sky-300">انتخاب: {{ name(selected) }} — محدوده را روی بوم بکشید.</span>
        <button v-if="selected" @click="selected = null; start = end = null">لغو انتخاب</button>
      </div>
      <div v-if="menuOpen" class="widget-menu" @keydown.esc="menuOpen = false">
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <strong>کتابخانهٔ ویجت‌ها</strong>
          <input v-model="search" type="search" aria-label="جستجوی ویجت" placeholder="جستجوی عنوان ویجت…" />
          <select v-model="typeFilter" aria-label="نوع ویجت">
            <option value="">همهٔ انواع</option>
            <option v-for="type in [...new Set(pool.map(item => item.widgetType))]" :key="type" :value="type">{{ ({KPI:'کارت آماری',TABLE:'جدول',CHART_BAR:'میله‌ای',CHART_PIE:'حلقه‌ای',CHART_LINE:'خطی'})[type] || type }}</option>
          </select>
          <button @click="menuOpen = false" aria-label="بستن فهرست ویجت‌ها">×</button>
        </div>
        <div class="widget-cards">
          <button v-for="widget in filteredPool" :key="widget.widgetId" class="widget-card" draggable="true"
            :aria-pressed="selected === widget.widgetId" @click="selectWidget(widget.widgetId)"
            @dragstart="$event.dataTransfer.setData('text/plain', String(widget.widgetId))">
            <WidgetThumbnail :widget="widget" />
            <strong>{{ widget.widgetTitle }}</strong>
            <span class="block text-xs text-gray-400">#{{ widget.widgetId }} · {{ widget.gridWidth }} × {{ widget.gridHeight }} خانه {{ widget.isVisible === false ? '· غیرفعال' : '' }}</span>
          </button>
        </div>
        <p v-if="!filteredPool.length" class="py-4 text-gray-400">ویجتی با این مشخصات برای افزودن موجود نیست.</p>
        <router-link data-action="create" to="/admin/widget-settings" class="inline-block mt-3 text-sky-300">ساخت ویجت جدید ←</router-link>
      </div>
      <div class="board" dir="ltr" :style="{gridTemplateRows:'repeat(' + rowCount + ', 48px)'}"
        @pointerdown="begin" @pointermove="start && (end = cell($event))" @pointerup="finish" @pointercancel="start = end = null"
        @dragover.prevent @drop.prevent="drop">
        <article v-for="tile in tiles" :key="tile.id" :style="position(tile)" dir="rtl" class="tile">
          <strong>{{ name(tile.id) }}</strong>
          <span class="text-xs text-gray-400"> · {{ tile.width }} × {{ tile.height }}</span>
          <WidgetThumbnail :widget="widgetById(tile.id)" />
          <button data-action="edit" @pointerdown.stop @click="selected = tile.id">تغییر محدوده</button>
          <button data-action="delete" @pointerdown.stop @click="tiles = tiles.filter(item => item.id !== tile.id); selected = null">حذف از داشبورد</button>
        </article>
        <div v-if="rectangle" class="preview" :style="position(rectangle)"></div>
      </div>
      <button data-action="create" @click="extraRows += 4">افزودن ردیف به بوم</button>
    </fieldset>
    <dialog ref="switchDialog" class="switch-dialog">
      <h2 class="font-bold text-lg">تغییرات ذخیره نشده دارید</h2>
      <p class="my-4 text-gray-300">با تعویض داشبورد، تغییرات فعلی از دست می‌رود. برای ذخیره، به طراحی برگردید.</p>
      <div class="flex gap-3">
        <button type="button" autofocus @click="switchDialog.close()">بازگشت به طراحی</button>
        <button type="button" @click="discardAndSwitch">ادامه بدون ذخیره</button>
      </div>
    </dialog>
  </main>
</template>

<style scoped>
.design-header { background:linear-gradient(125deg,#292535,#211f2b); border:1px solid #484152; border-radius:18px; padding:20px }
.header-top { display:flex; justify-content:space-between; gap:16px; align-items:center; flex-wrap:wrap }
.header-fields { display:flex; flex-wrap:wrap; gap:14px; align-items:end; margin-top:20px; padding-top:18px; border-top:1px solid #ffffff12 }
.header-field { display:flex; flex:1 1 240px; flex-direction:column; gap:8px; min-width:0; font-size:13px }
.header-field input,.header-field select { width:100%; min-height:42px }
.new-button { min-height:42px }
.save-status { font-size:12px; color:#94a3b8 }
.save-status.changed { color:#fbbf24 }
button.save-button { background:#2563eb; border-color:#3b82f6; padding:10px 20px; font-weight:600 }
.preview-link { font-size:13px; color:#bae6fd }
.switch-dialog { margin:auto; max-width:min(460px,90vw); background:#272331; color:#f1f5f9; padding:24px; border:1px solid #655b78; border-radius:16px }
.switch-dialog::backdrop { background:#0009 }
button, select, input { background:#302d39; border:1px solid #615b70; border-radius:.5rem; padding:.35rem .65rem }
button[aria-pressed=true], button:hover { border-color:#60a5fa }
button:disabled { opacity:.5 }
.board { display:grid; grid-template-columns:repeat(12,minmax(0,1fr)); position:relative; touch-action:none; user-select:none;
  background-color:#211e29; background-image:linear-gradient(to right,#575163 1px,transparent 1px),linear-gradient(to bottom,#575163 1px,transparent 1px),conic-gradient(#ffffff07 25%,transparent 0 50%,#ffffff07 0 75%,transparent 0);
  background-size:calc(100% / 12) 48px,100% 48px,calc(100% / 6) 96px; outline:1px solid #575163 }
.tile,.preview { min-width:0; margin:2px; border-radius:.4rem; padding:.3rem; border:1px solid #5a81af; background:#26384c; overflow:auto }
.tile button { margin-inline:.25rem; font-size:.75rem }
.preview { pointer-events:none; z-index:1; background:#60a5fa55; border-color:#93c5fd }
.widget-menu { padding:16px; border:1px solid #475569; background:#1d1b26; border-radius:16px }
.widget-cards { display:grid; grid-template-columns:repeat(auto-fill,minmax(180px,1fr)); gap:12px; max-height:320px; overflow:auto }
.widget-card { text-align:right; padding:12px; background:#292634; transition:border-color .15s,background .15s }
.widget-card:hover { background:#303247 }
.widget-card strong { display:block; margin:8px 0; overflow-wrap:anywhere }
button:focus-visible, input:focus-visible, select:focus-visible { outline:2px solid var(--ui-focus); outline-offset:3px }
:root[data-theme="light"] .board { background-color:var(--ui-layer); background-image:linear-gradient(to right,var(--ui-line) 1px,transparent 1px),linear-gradient(to bottom,var(--ui-line) 1px,transparent 1px); outline-color:var(--ui-line) }
:root[data-theme="light"] .tile,
:root[data-theme="light"] .widget-card,
:root[data-theme="light"] button,
:root[data-theme="light"] select,
:root[data-theme="light"] input {
  background:var(--ui-surface); border-color:var(--ui-line); color:var(--ui-text)
}
:root[data-theme="light"] .tile { border-color:var(--ui-muted) }
:root[data-theme="light"] .widget-card:hover,
:root[data-theme="light"] button[aria-pressed="true"],
:root[data-theme="light"] .preview { background:var(--ui-layer-hover); border-color:var(--ui-focus) }
:root[data-theme="light"] .preview { background:var(--ui-selected) }
:root[data-theme="light"] input::placeholder { color:var(--ui-muted); opacity:1 }
:root[data-theme="light"] .preview-link { color:var(--ui-focus) }
:root[data-theme="light"] .save-status { color:var(--ui-muted) }
:root[data-theme="light"] .save-status.changed { color:var(--ui-warning) }
</style>
