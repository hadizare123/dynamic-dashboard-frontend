<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { apiFetch } from '../../api/authApi'

const props = defineProps({ sourceId: { type: Number, required: true }, disabled: Boolean })
const schemas = ref([]), schema = ref(''), relations = ref([]), search = ref(''), showAllRelations = ref(false)
const relationList = ref(null)
const searchTerm = computed(() => search.value.trim().toLowerCase())
const wantsRelations = computed(() => showAllRelations.value || Boolean(searchTerm.value))
const refresh = ref(0), board = ref(null), viewport = ref(null), nodes = ref([]), links = ref([])
const selected = ref(null), moving = ref(null), dragging = ref(null), over = ref(false)
const notice = ref(''), problem = ref(false)
const requests = new Map()
const WIDTH = 224, HEADER = 60, ROW = 46, LIST_MAX = ROW * 6, PAD = 12
const ITEM_TYPE = 'application/x-dashboard-canvas-relation'
const kindLabel = { number: 'عددی', text: 'متنی', date: 'تاریخ', datetime: 'تاریخ و زمان', other: 'سایر' }
const relationLabel = { table: 'جدول', view: 'ویو', materialized_view: 'ویوی مادی‌شده' }
const relationTitle = node => node.label || ''
const columnTitle = column => column.label || ''
const tooltip = (name, label) => label && label !== name ? `${name}\n${label}` : name
const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(max, min))
let nextCard = 0, nextLink = 0, pointer = null

function tell(message, error = false) {
  notice.value = message
  problem.value = error
}

async function metadata(sourceId, resource, signal, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = `/api/admin/dashboard/queries/builder/sources/${sourceId}/${resource}`
  const response = await apiFetch(`${path}${query ? `?${query}` : ''}`, { signal })
  const body = await response.json().catch(() => null)
  if (response.ok && body !== null) return body
  if (response.status === 404 && (!body?.detail || body.detail === 'Not Found')) {
    throw new Error(`مسیر کاتالوگ در بک‌اندِ در حال اجرا پیدا نشد (HTTP 404). نصب و راه‌اندازی مجدد بک‌اند را بررسی کنید. مسیر: ${path}`)
  }
  throw new Error(typeof body?.detail === 'string' ? body.detail : 'خواندن ساختار منبع ممکن نشد.')
}

function useCatalog(deps, loader, reset, apply) {
  const loading = ref(false), error = ref('')
  watch(deps, async (values, _, onCleanup) => {
    reset()
    error.value = ''
    const controller = new AbortController()
    onCleanup(() => controller.abort())
    const pending = loader(values, controller.signal)
    loading.value = Boolean(pending)
    if (!pending) return
    try {
      const data = await pending
      if (!controller.signal.aborted) apply(data)
    } catch (e) {
      if (!controller.signal.aborted) error.value = e.message || 'خواندن ساختار منبع ممکن نشد.'
    } finally {
      if (!controller.signal.aborted) loading.value = false
    }
  }, { immediate: true })
  return [loading, error]
}

watch(() => props.sourceId, () => {
  showAllRelations.value = false
  search.value = ''
  clearBoard()
}, { flush: 'sync' })
const [schemasLoading, schemasError] = useCatalog([() => props.sourceId, refresh], ([id], signal) =>
  id && metadata(id, 'schemas', signal), () => {
  schema.value = ''
  schemas.value = []
  relations.value = []
}, data => {
  schemas.value = data.schemas
  schema.value = data.default_schema || (data.schemas.length === 1 ? data.schemas[0] : '')
})
const [relationsLoading, relationsError] = useCatalog([() => props.sourceId, schema, wantsRelations], ([id, name, wantsList], signal) =>
  id && name && wantsList && metadata(id, 'relations', signal, { schema_name: name }), () => {
  relations.value = []
  dragging.value = null
  over.value = false
}, data => { relations.value = data })

const filtered = computed(() => {
  const term = searchTerm.value
  return term ? relations.value.filter(item => item.name.toLowerCase().includes(term)) : relations.value
})
watch(searchTerm, () => {
  if (relationList.value) relationList.value.scrollTop = 0
}, { flush: 'post' })
const nodeIndex = computed(() => new Map(nodes.value.map(node => [node.key, node])))
const heightOf = node => HEADER + (node.columns.length ? Math.min(node.columns.length * ROW, LIST_MAX) : 44)
const boardHeight = computed(() => nodes.value.reduce((height, node) => Math.max(height, node.y + heightOf(node) + PAD), 370))
const boardWidth = computed(() => nodes.value.reduce((width, node) => Math.max(width, node.x + WIDTH + PAD), 620))
const actualBoardHeight = () => board.value?.clientHeight || boardHeight.value
const cardLabel = node => `${node.schema}.${node.name} (${node.alias})`
const endpointText = end => end && `${nodeIndex.value.get(end.key)?.alias}.${end.name}`
const same = (a, b) => a?.key === b?.key && a?.name === b?.name
const endpointsByNode = computed(() => {
  const index = new Map()
  for (const link of links.value) {
    for (const [end, peer, side] of [[link.a, link.b, 'left'], [link.b, link.a, 'right']]) {
      if (!index.has(end.key)) index.set(end.key, new Map())
      const columns = index.get(end.key)
      if (!columns.has(end.name)) columns.set(end.name, [])
      columns.get(end.name).push({ link, peer, side })
    }
  }
  return index
})
const columnEndpoints = (node, column) => endpointsByNode.value.get(node.key)?.get(column.name) ?? []
const joinStyle = link => link.keepA ? (link.keepB ? 'join-full' : 'join-left') : (link.keepB ? 'join-right' : 'join-inner')
const joinType = link => link.keepA ? (link.keepB ? 'FULL OUTER JOIN' : 'LEFT OUTER JOIN') : (link.keepB ? 'RIGHT OUTER JOIN' : 'INNER JOIN')

function toggleJoinSide(link, side) {
  if (props.disabled) return
  if (side === 'left') link.keepA = !link.keepA
  else link.keepB = !link.keepB
  tell(`نوع اتصال به ${joinType(link)} تغییر کرد.`)
}

function place(node, x, y) {
  node.x = clamp(x, PAD, (board.value?.clientWidth || 620) - WIDTH - PAD)
  node.y = Math.max(PAD, y)
}

function add(item, x, y) {
  if (props.disabled || !schema.value || !relations.value.some(candidate => candidate.name === item.name)) return
  const schemaName = schema.value
  const key = ++nextCard
  let slot = 0
  const coords = i => [i % 2 === 0 ? (board.value?.clientWidth || 620) - WIDTH - 38 : 38, 24 + Math.floor(i / 2) * (HEADER + LIST_MAX + PAD)]
  let [left, top] = coords(slot)
  if (x === undefined || y === undefined) {
    while (nodes.value.some(node => Math.abs(node.x - left) < WIDTH && top < node.y + heightOf(node) && node.y < top + HEADER + LIST_MAX)) {
      ;[left, top] = coords(++slot)
    }
  }
  const node = { key, alias: `t${key}`, name: item.name, label: '', kind: item.kind, schema: schemaName, x: 0, y: 0, scroll: 0, columns: [], foreignKeys: [], ready: false, loading: true, error: '' }
  place(node, x ?? left, y === undefined ? top : Math.min(y, actualBoardHeight() - HEADER - PAD))
  nodes.value.push(node)
  const added = nodeIndex.value.get(key)
  void loadColumns(added)
  void nextTick(() => reveal(added))
}

function reveal(node) {
  const area = viewport.value
  if (!area || !area.clientWidth || nodeIndex.value.get(node.key) !== node) return
  if (node.x < area.scrollLeft) area.scrollLeft = node.x - PAD
  else if (node.x + WIDTH > area.scrollLeft + area.clientWidth) area.scrollLeft = node.x + WIDTH + PAD - area.clientWidth
  if (node.y < area.scrollTop) area.scrollTop = node.y - PAD
  else if (node.y + HEADER > area.scrollTop + area.clientHeight) area.scrollTop = node.y - PAD
}

async function loadColumns(node) {
  if (!node || requests.has(node.key)) return
  const controller = new AbortController()
  requests.set(node.key, controller)
  node.loading = true
  node.error = ''
  try {
    const data = await metadata(props.sourceId, 'columns', controller.signal, { schema_name: node.schema, relation: node.name, include_labels: 'true' })
    if (!controller.signal.aborted) {
      node.columns = Array.isArray(data) ? data : data.columns
      node.label = Array.isArray(data) ? '' : data.relation_label
      node.foreignKeys = data.foreign_keys ?? []
      node.ready = true
      connectNewCard(node)
    }
  } catch (e) {
    if (!controller.signal.aborted) node.error = e.message || 'خواندن ستون‌ها ممکن نشد.'
  } finally {
    if (!controller.signal.aborted) {
      requests.delete(node.key)
      node.loading = false
    }
  }
}

const hasLink = (a, b) => links.value.some(link => (same(link.a, a) && same(link.b, b)) || (same(link.a, b) && same(link.b, a)))
const newLink = (a, b) => ({ id: ++nextLink, a, b, keepA: false, keepB: false })

function connectNewCard(node) {
  let added = 0
  const connect = (child, parent) => {
    for (const fk of child.foreignKeys) {
      if (fk.schema !== parent.schema || fk.relation !== parent.name) continue
      if (!fk.referred_columns.every(name => parent.columns.some(column => column.name === name))) continue
      fk.columns.forEach((name, index) => {
        const a = { key: child.key, name }, b = { key: parent.key, name: fk.referred_columns[index] }
        if (hasLink(a, b)) return
        links.value.push(newLink(a, b))
        added++
      })
    }
  }
  for (const peer of nodes.value) {
    if (peer.key === node.key || !peer.ready) continue
    connect(node, peer)
    connect(peer, node)
  }
  if (added) tell('اتصال INNER JOIN بر اساس کلید خارجی دیتابیس اضافه شد.')
}

function removeNode(key) {
  if (props.disabled) return
  requests.get(key)?.abort()
  requests.delete(key)
  if (moving.value === key) endMove()
  if (selected.value?.key === key) selected.value = null
  links.value = links.value.filter(link => link.a.key !== key && link.b.key !== key)
  nodes.value = nodes.value.filter(node => node.key !== key)
  tell('کارت و اتصال‌های مربوط به آن از بوم حذف شدند.')
}

function clearBoard() {
  for (const request of requests.values()) request.abort()
  requests.clear()
  endMove()
  dragging.value = null
  over.value = false
  selected.value = null
  links.value = []
  nodes.value = []
  tell('')
}
onBeforeUnmount(clearBoard)

function selectColumn(node, column) {
  if (props.disabled || column.kind === 'other') return
  const end = { key: node.key, name: column.name, kind: column.kind }
  if (same(selected.value, end)) {
    selected.value = null
    tell('انتخاب ستون لغو شد.')
  } else if (!selected.value || selected.value.key === end.key) {
    selected.value = end
    tell('حالا ستون متناظر را از کارت دیگری انتخاب کنید.')
  } else if (selected.value.kind !== end.kind) {
    tell('نوع این دو ستون یکسان نیست؛ ستون هم‌نوع انتخاب کنید.', true)
  } else if (hasLink(selected.value, end)) {
    selected.value = null
    tell('این دو ستون قبلاً به هم وصل شده‌اند.')
  } else {
    links.value.push(newLink(selected.value, end))
    selected.value = null
    tell('اتصال روی بوم اضافه شد.')
  }
}

function wire(link) {
  const a = nodeIndex.value.get(link.a.key), b = nodeIndex.value.get(link.b.key)
  const rowY = (node, end) => {
    const row = node.columns.findIndex(column => column.name === end.name)
    const height = Math.min(LIST_MAX, node.columns.length * ROW)
    return node.y + HEADER + clamp((row + 0.5) * ROW - node.scroll, 5, height - 5)
  }
  const direction = a.x <= b.x ? 1 : -1
  const x1 = a.x + (direction === 1 ? WIDTH : 0), x2 = b.x + (direction === 1 ? 0 : WIDTH)
  const y1 = rowY(a, link.a), y2 = rowY(b, link.b)
  const bend = Math.max(35, Math.abs(x1 - x2) * 0.43)
  return `M ${x1} ${y1} C ${x1 + direction * bend} ${y1}, ${x2 - direction * bend} ${y2}, ${x2} ${y2}`
}

function dragStart(event, item) {
  if (props.disabled || !event.dataTransfer) {
    event.preventDefault()
    return
  }
  dragging.value = { schema: schema.value, item }
  event.dataTransfer.setData(ITEM_TYPE, item.name)
  event.dataTransfer.effectAllowed = 'copy'
}
function dragOver(event) {
  if (!dragging.value || props.disabled) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'copy'
  over.value = true
}
function dragEnd() { dragging.value = null; over.value = false }
function drop(event) {
  const entry = dragging.value
  dragEnd()
  if (!entry || props.disabled || entry.schema !== schema.value) return
  event.preventDefault()
  if (event.dataTransfer?.getData(ITEM_TYPE) !== entry.item.name) return
  const rect = board.value.getBoundingClientRect()
  add(entry.item, event.clientX - rect.left - WIDTH / 2, event.clientY - rect.top - HEADER / 2)
}
function startMove(event, node) {
  if (props.disabled || event.button !== 0 || pointer) return
  event.currentTarget.setPointerCapture?.(event.pointerId)
  moving.value = node.key
  pointer = { id: event.pointerId, mouseX: event.clientX, mouseY: event.clientY, x: node.x, y: node.y, maxY: actualBoardHeight() - HEADER - PAD }
}
function move(event, node) {
  if (props.disabled || moving.value !== node.key || pointer?.id !== event.pointerId) return
  place(node, pointer.x + event.clientX - pointer.mouseX, Math.min(pointer.maxY, pointer.y + event.clientY - pointer.mouseY))
}
function endMove(event) {
  if (event && pointer?.id !== event.pointerId) return
  moving.value = null
  pointer = null
}
function keyboardMove(event, node) {
  const offsets = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }
  const offset = offsets[event.key]
  if (!offset || props.disabled) return
  event.preventDefault()
  place(node, node.x + offset[0], node.y + offset[1])
  void nextTick(() => reveal(node))
}
</script>

<template>
  <section class="canvas" dir="rtl" aria-label="بوم طراحی کوئری" @keydown.enter="($event.target.tagName === 'INPUT' && !$event.isComposing) && $event.preventDefault()">
    <div class="intro">
      <p>جدول‌ها و ویوها را روی بوم بچینید؛ کلیدهای خارجی ثبت‌شده خودکار وصل می‌شوند. اتصال دستی ستون‌های هم‌نوع هم ممکن است.</p>
    </div>
    <div class="layout">
      <aside class="library" aria-label="جدول‌ها و ویوها">
        <div class="bar"><strong>جدول‌ها و ویوها</strong><button type="button" :disabled="disabled || schemasLoading" @click="refresh++">بازخوانی</button></div>
        <label>اسکیما
          <select v-model="schema" dir="ltr" :disabled="disabled || schemasLoading || !schemas.length" aria-label="اسکیما">
            <option value="">انتخاب کنید</option>
            <option v-for="name in schemas" :key="name" :value="name">{{ name }}</option>
          </select>
        </label>
        <label class="show-relations"><input v-model="showAllRelations" type="checkbox" :disabled="disabled || !schema || schemasLoading" @change="$event.target.checked && (search = '')"> نمایش همهٔ جدول‌ها و ویوها</label>
        <input v-model="search" type="search" aria-label="جست‌وجوی جدول یا ویو" placeholder="جست‌وجوی نام…" :disabled="disabled || !schema || schemasLoading">
        <p v-if="schemasLoading || relationsLoading" role="status">در حال خواندن ساختار…</p>
        <p v-else-if="schemasError || relationsError" role="alert" class="error">{{ schemasError || relationsError }}</p>
        <p v-else-if="!schemas.length">اسکیمای قابل‌نمایش پیدا نشد.</p>
        <p v-else-if="!schema">ابتدا اسکیما را انتخاب کنید.</p>
        <p v-else-if="!wantsRelations">نام جدول یا ویو را جست‌وجو کنید، یا «نمایش همه» را فعال کنید.</p>
        <p v-else-if="!filtered.length">{{ searchTerm ? 'نتیجه‌ای برای جست‌وجو پیدا نشد.' : 'جدول یا ویویی پیدا نشد.' }}</p>
        <ul v-else ref="relationList" class="relations" tabindex="0" aria-label="فهرست جدول‌ها و ویوها">
          <li v-for="item in filtered" :key="item.name" :draggable="!disabled" @dragstart="dragStart($event, item)" @dragend="dragEnd">
            <span class="entry"><code dir="ltr">{{ item.name }}</code><small>{{ relationLabel[item.kind] }}</small></span>
            <button type="button" :disabled="disabled" :aria-label="`افزودن ${item.name}`" @click="add(item)">+</button>
          </li>
        </ul>
        <p>برای اتصال یک جدول به خودش، آن را دوبار با «+» یا با کشیدن به بوم اضافه کنید.</p>
      </aside>
      <div class="workspace">
        <div class="bar workspace-bar"><strong>بوم اتصال</strong><button type="button" :disabled="disabled || !nodes.length" @click="clearBoard">پاک‌کردن بوم</button></div>
        <div ref="viewport" class="board-scroll" dir="ltr" tabindex="0" aria-label="ناحیهٔ پیمایش بوم">
          <div ref="board" class="board" :class="{ over }" :style="{ height: `${boardHeight}px`, minWidth: `${boardWidth}px` }" @dragover="dragOver" @drop="drop" @dragleave.self="over = false">
            <div v-if="!nodes.length" class="empty" dir="rtl">بوم خالی است؛ یک جدول یا ویو اضافه کنید.</div>
            <svg class="wires" aria-hidden="true"><path v-for="link in links" :key="link.id" :class="joinStyle(link)" :d="wire(link)" /></svg>
            <article v-for="node in nodes" :key="node.key" class="node" :class="{ moving: moving === node.key }" :style="{ left: `${node.x}px`, top: `${node.y}px`, '--header-height': `${HEADER}px`, '--row-height': `${ROW}px`, '--list-max': `${LIST_MAX}px` }" :aria-label="cardLabel(node)">
              <div class="node-head">
                <button type="button" class="handle" :disabled="disabled" :aria-label="`جابه‌جایی ${cardLabel(node)} با کلیدهای جهت‌نما`" :title="tooltip(cardLabel(node), relationTitle(node))"
                  @pointerdown="startMove($event, node)" @pointermove="move($event, node)" @pointerup="endMove" @pointercancel="endMove" @lostpointercapture="endMove" @keydown="keyboardMove($event, node)">
                  <bdi v-if="relationTitle(node) && relationTitle(node) !== node.name" class="relation-title">{{ relationTitle(node) }}</bdi>
                  <code>{{ node.name }}</code><small>{{ node.alias }} · {{ node.schema }}</small>
                </button>
                <button type="button" :disabled="disabled" :aria-label="`حذف ${cardLabel(node)}`" @click="removeNode(node.key)">×</button>
              </div>
              <div v-if="node.loading" class="node-message" dir="rtl" role="status">در حال خواندن ستون‌ها…</div>
              <div v-else-if="node.error" class="node-message" dir="rtl"><small role="alert" class="error">{{ node.error }}</small><button type="button" :disabled="disabled" @click="loadColumns(node)">تلاش دوباره</button></div>
              <div v-else-if="!node.columns.length" class="node-message" dir="rtl">ستونی پیدا نشد.</div>
              <div v-else class="columns" @scroll.passive="node.scroll = $event.currentTarget.scrollTop">
                <div v-for="column in node.columns" :key="column.name" class="column-row">
                  <button type="button" class="column" :class="{ connected: columnEndpoints(node, column).length }"
                    :disabled="disabled || column.kind === 'other'" :title="tooltip(column.name, [columnTitle(column), column.kind === 'other' ? 'اتصال برای این نوع پشتیبانی نمی‌شود.' : ''].filter(Boolean).join('\n'))"
                    :aria-pressed="same(selected, { key: node.key, name: column.name })" @click="selectColumn(node, column)">
                    <span class="dot" aria-hidden="true"></span>
                    <span class="column-text"><bdi v-if="columnTitle(column) && columnTitle(column) !== column.name" class="column-title">{{ columnTitle(column) }}</bdi><code>{{ column.name }}</code></span>
                    <small dir="rtl">{{ kindLabel[column.kind] }}</small>
                  </button>
                  <div v-if="columnEndpoints(node, column).length" class="join-controls">
                    <button v-for="{ link, peer, side } in columnEndpoints(node, column)" :key="link.id" type="button" class="join-side" :class="joinStyle(link)"
                      :disabled="disabled" :aria-pressed="side === 'left' ? link.keepA : link.keepB"
                      :aria-label="`حفظ ردیف‌های بدون تطابق ${node.alias}.${column.name} در اتصال با ${endpointText(peer)}`"
                      :title="`#${link.id} · ${endpointText(peer)} · ${joinType(link)}`" @click="toggleJoinSide(link, side)">+<small v-if="columnEndpoints(node, column).length > 1">{{ link.id }}</small></button>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
        <div class="details">
          <p class="status" :class="{ error: problem }" role="status">{{ notice || 'برای اتصال، یک ستون از هر کارت انتخاب کنید.' }} <code v-if="selected" dir="ltr">{{ endpointText(selected) }}</code></p>
          <strong>اتصال‌ها</strong>
          <p v-if="!links.length">هنوز اتصالی ایجاد نشده است.</p>
          <template v-else>
            <p>«+» کنار ستونِ متصل روی کارت، ردیف‌های بدون تطابق آن سمت را هم نگه می‌دارد. ستون اولِ اتصال دستی یا ستونِ کلید خارجی در اتصال خودکار سمت چپ است؛ جابه‌جایی کارت‌ها این ترتیب را عوض نمی‌کند.</p>
            <ul class="links">
              <li v-for="link in links" :key="link.id">
                <div class="join-edge" :class="joinStyle(link)" dir="ltr">
                  <code class="join-id">#{{ link.id }}</code>
                  <code class="join-anchor">{{ endpointText(link.a) }}</code>
                  <code class="join-kind">{{ joinType(link) }}</code>
                  <code class="join-anchor">{{ endpointText(link.b) }}</code>
                </div>
                <button type="button" :disabled="disabled" @click="links = links.filter(item => item.id !== link.id); tell('اتصال حذف شد.')">حذف اتصال</button>
              </li>
            </ul>
          </template>
        </div>
      </div>
    </div>
    <p class="footnote">بوم موقت است، SQL نمی‌سازد و دادهٔ گزارش را نمی‌خواند. فقط متن کادر SQL دستی با گزینهٔ ثبت کوئری ذخیره می‌شود.</p>
  </section>
</template>

<style scoped>
.canvas { --panel: #201d2a; --line: #473d59; --text: #f5efff; --muted: #c9bddc; --active: #a9f0d8; color: var(--text); color-scheme: dark; container-type: inline-size; min-height: 100%; display: flex; flex-direction: column; }
.intro { margin-block-end: .35rem; }
.canvas p { font-size: .82rem; color: var(--muted); margin-block: .45rem; }
.layout { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(170px, 265px) minmax(0, 1fr); gap: .75rem; align-items: stretch; }
.library, .workspace { border: 1px solid var(--line); border-radius: 12px; background: var(--panel); min-width: 0; }
.library, .details { padding: .75rem; }
.workspace, .library { display: flex; flex-direction: column; }
.workspace { overflow: hidden; }
.library { overflow-wrap: anywhere; }
.bar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .4rem; }
.workspace-bar { padding: .65rem .75rem; }
.canvas button, .canvas select, .canvas input { color: inherit; border: 1px solid #554667; border-radius: 7px; background: #332944; padding: .23rem .5rem; font-size: .8rem; }
.canvas button:not(:disabled) { cursor: pointer; }
.canvas button:hover:not(:disabled) { background: #473662; }
.canvas button:disabled, .canvas select:disabled { opacity: .55; }
.canvas :focus-visible { outline: 2px solid var(--active); outline-offset: -2px; }
.library label { display: block; margin-block-start: .65rem; font-size: .8rem; }
.library input[type=search], .library select { width: 100%; margin-block: .3rem; background: #171321; }
.library .show-relations { display: flex; align-items: center; gap: .4rem; margin-block: .35rem; }
.show-relations input { margin: 0; accent-color: #a9f0d8; }
.relations, .links { list-style: none; padding: 0; margin: .4rem 0 0; }
.relations { max-height: clamp(135px, 50dvh, 680px); overflow-y: auto; overscroll-behavior-y: contain; scrollbar-gutter: stable; }
.relations li, .links li { display: flex; align-items: center; justify-content: space-between; gap: .35rem; border: 1px solid var(--line); border-radius: 7px; padding: .3rem .4rem; margin-block-end: .3rem; background: #292235; }
.relations li[draggable=true] { cursor: grab; }
.entry { min-width: 0; }
.entry code, .links code, .status code { overflow-wrap: anywhere; }
.entry small, .handle small { display: block; color: var(--muted); }
.board-scroll { flex: 1 1 370px; min-height: 260px; overflow: auto; border-block: 1px solid var(--line); }
.board { position: relative; min-width: 620px; min-height: 100%; isolation: isolate; background: radial-gradient(circle, #443951 1px, transparent 1.4px) 0 0 / 18px 18px, #191622; }
.board.over { box-shadow: inset 0 0 0 2px #bbabff; }
.empty { position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); pointer-events: none; }
.wires { position: absolute; width: 100%; height: 100%; inset: 0; z-index: 1; pointer-events: none; }
.join-inner { --join-color: #9df2d5; }
.join-left { --join-color: #8ecbff; }
.join-right { --join-color: #ffd08a; }
.join-full { --join-color: #e4adff; }
.wires path { fill: none; stroke: var(--join-color); stroke-width: 2.5; }
.node { position: absolute; z-index: 2; width: 224px; box-sizing: border-box; border-radius: 9px; overflow: hidden; outline: 1px solid #685481; background: #282033; box-shadow: 0 7px 15px #10091b77; }
.node.moving, .node:focus-within { z-index: 3; }
.node-head { height: var(--header-height); box-sizing: border-box; display: flex; align-items: center; gap: 5px; padding: 3px 6px; background: #3b2c53; }
.canvas .handle { flex: 1; min-width: 0; padding: 0 4px; border: 0; background: transparent; cursor: grab; touch-action: none; user-select: none; text-align: left; }
.handle code, .handle small, .column code, .relation-title, .column-title { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.relation-title, .column-title { color: #f5efff; font-weight: 600; line-height: 1.25; text-align: left; }
.column-title { font-size: .75rem; }
.column-text { flex: 1; min-width: 0; }
.column-title + code, .relation-title + code { color: var(--muted); font-size: .72rem; }
.canvas .handle:active { cursor: grabbing; }
.columns { max-height: var(--list-max); overflow: auto; }
.column-row { height: var(--row-height); box-sizing: border-box; border-bottom: 1px solid var(--line); display: flex; }
.canvas .column { flex: 1; min-width: 0; border: 0; border-radius: 0; display: flex; gap: .3rem; align-items: center; background: transparent; text-align: left; }
.column small { margin-left: auto; color: var(--muted); font-size: .65rem; flex: none; }
.canvas .column[aria-pressed=true] { background: #50396d; box-shadow: inset 0 0 0 1px #bbabff; }
.dot { width: 6px; height: 6px; flex: none; border-radius: 50%; background: #bca6f6; }
.connected .dot { background: var(--active); box-shadow: 0 0 6px var(--active); }
.node-message { height: 44px; overflow: auto; padding: .25rem .4rem; font-size: .75rem; }
.node-message button { margin-inline-start: .25rem; }
.canvas .status, .links code { color: var(--active); }
.canvas .error { color: #ffbdcd; }
.links { max-height: 155px; overflow: auto; }
.links li { flex-wrap: wrap; }
.links button { flex: none; }
.join-edge { flex: 1 1 20rem; min-width: 0; display: grid; grid-template-columns: auto minmax(0, 1fr) max-content minmax(0, 1fr); gap: .35rem; align-items: center; }
.join-anchor { text-align: center; }
.links .join-kind, .links .join-id { color: var(--join-color); }
.join-kind { border-radius: 5px; padding: .2rem .3rem; font-size: clamp(.61rem, 1.4vw, .8rem); text-align: center; background: #1d1629; }
.join-controls { display: flex; align-items: center; gap: 3px; max-width: 45%; padding-inline: 3px; overflow-x: auto; scrollbar-width: thin; }
.canvas .join-side { flex: none; min-width: 22px; height: 23px; padding: 0 3px; line-height: 1; border-color: var(--join-color); color: var(--join-color); background: #1d1629; }
.canvas .join-side small { margin-inline-start: 1px; font-size: .65rem; }
.canvas .join-side[aria-pressed=true] { background: var(--join-color); color: #191622; font-weight: 700; }
.footnote { margin-block-start: .65rem !important; }
@container (max-width: 690px) {
  .layout { grid-template-columns: minmax(0, 1fr); }
  .relations { max-height: 135px; }
  .board-scroll { max-height: 55dvh; }
}
</style>
