<script>
let nextPanelId = 0
</script>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { apiFetch } from '../../api/authApi'
import { canHaveCondition, canvasSql, projectionKey } from './canvasSql'
import SqlCanvasEditor from './SqlCanvasEditor.vue'
import CanvasAssistant from './CanvasAssistant.vue'

const emit = defineEmits(['apply-sql'])

const props = defineProps({ sourceId: { type: Number, required: true }, disabled: Boolean })
const schemas = ref([]), schema = ref(''), relations = ref([]), search = ref(''), showAllRelations = ref(false)
const relationList = ref(null)
const searchTerm = computed(() => search.value.trim().toLowerCase())
const wantsRelations = computed(() => showAllRelations.value || Boolean(searchTerm.value))
const refresh = ref(0), board = ref(null), viewport = ref(null), nodes = ref([]), links = ref([])
const selected = ref(null), moving = ref(null), dragging = ref(null), over = ref(false)
const fields = ref([]), groups = ref([]), groupChoice = ref(''), distinct = ref(false)
const orderBy = ref([]), orderChoice = ref('')
const projections = computed(() => fields.value.flatMap(field => {
  const column = columnRef(field)
  return field.functions.length ? field.functions.map(fn => ({ ...column, ...fn })) : [column]
}))
const sql = computed(() => canvasSql(nodes.value, links.value, projections.value, groups.value, distinct.value, orderBy.value))
const queryReady = computed(() => sql.value.startsWith('SELECT '))
const manualSql = ref(null)
const editingManually = computed(() => manualSql.value !== null)
const generatedText = computed(() => queryReady.value ? sql.value : '')
const canPreview = computed(() => props.sourceId != null && (editingManually.value ? Boolean(manualSql.value.trim()) : queryReady.value))
const editorText = computed({
  get: () => manualSql.value ?? generatedText.value,
  set: value => { if (editingManually.value || value !== generatedText.value) manualSql.value = value },
})
const restoreDialog = ref(null)
function requestRestoreCanvasSql() {
  if (props.disabled || !editingManually.value) return
  if (manualSql.value === generatedText.value) manualSql.value = null
  else restoreDialog.value?.showModal()
}
function confirmRestoreCanvasSql() {
  restoreDialog.value?.close()
  if (!props.disabled && editingManually.value) manualSql.value = null
}
const refKey = ({ key, name }) => JSON.stringify([key, name])
const columnRef = ({ key, name }) => ({ key, name })
const aggregateOptions = kind => kind === 'other' ? [] : ['COUNT', 'COUNT_DISTINCT', ...(kind === 'number' ? ['SUM', 'AVG'] : []), 'MIN', 'MAX']
const groupedField = field => groups.value.some(group => same(group, field))
const remainingFunctions = field => aggregateOptions(field.kind).filter(aggregate => !field.functions.some(fn => fn.aggregate === aggregate))
const aggregateLabel = aggregate => aggregate === 'COUNT_ALL' ? 'COUNT(*)' : aggregate === 'COUNT_DISTINCT' ? 'COUNT(DISTINCT)' : aggregate
const fieldOptions = computed(() => nodes.value.flatMap(node => node.columns.map(column => ({ key: node.key, name: column.name, kind: column.kind }))))
const groupOptions = computed(() => {
  const selectedGroups = new Set(groups.value.map(refKey))
  return fieldOptions.value.filter(field => field.kind !== 'other' && !selectedGroups.has(refKey(field)))
})
const sortOptions = computed(() => {
  const grouped = groups.value.length || projections.value.some(field => field.aggregate)
  const selected = new Map(fields.value.map(field => [refKey(field), field]))
  return fieldOptions.value.filter(field => field.kind !== 'other').flatMap(field => {
    const output = selected.get(refKey(field))
    const functions = output?.functions ?? []
    const rawInOutput = Boolean(output && (!functions.length || groupedField(field)))
    const rawAllowed = (!grouped || groupedField(field)) && (!distinct.value || !fields.value.length || rawInOutput)
    const column = columnRef(field)
    return [...(rawAllowed ? [{ ...column, aggregate: '' }] : []), ...functions.map(({ aggregate }) => ({ ...column, aggregate }))]
  })
})
const availableSorts = computed(() => {
  const used = new Set(orderBy.value.map(projectionKey))
  return sortOptions.value.filter(field => !used.has(projectionKey(field)))
})
watch(sortOptions, options => {
  const keys = new Set(options.map(projectionKey))
  if (orderBy.value.some(term => !keys.has(projectionKey(term)))) orderBy.value = orderBy.value.filter(term => keys.has(projectionKey(term)))
  if (!availableSorts.value.some(term => projectionKey(term) === orderChoice.value)) orderChoice.value = ''
})
function addSort() {
  const term = availableSorts.value.find(field => projectionKey(field) === orderChoice.value)
  if (!props.disabled && term) orderBy.value.push({ ...term, direction: 'ASC' })
  orderChoice.value = ''
}
function addGroup() {
  const option = groupOptions.value.find(field => refKey(field) === groupChoice.value)
  if (!props.disabled && option) groups.value.push(columnRef(option))
  groupChoice.value = ''
}
const newField = (node, column) => ({ key: node.key, name: column.name, kind: column.kind, functions: [] })
const pickedByNode = computed(() => {
  const map = new Map()
  for (const field of fields.value) {
    if (!map.has(field.key)) map.set(field.key, new Set())
    map.get(field.key).add(field.name)
  }
  return map
})
const pickedCount = node => pickedByNode.value.get(node.key)?.size ?? 0
function toggleField(node, column, checked) {
  if (props.disabled) return
  if (checked && !pickedByNode.value.get(node.key)?.has(column.name)) fields.value.push(newField(node, column))
  if (!checked) fields.value = fields.value.filter(field => !same(field, { key: node.key, name: column.name }))
}
function toggleAllFields(node, checked) {
  if (props.disabled || node.loading || node.error) return
  if (!checked) {
    fields.value = fields.value.filter(field => field.key !== node.key)
    return
  }
  const picked = pickedByNode.value.get(node.key)
  const additions = node.columns.filter(column => !picked?.has(column.name)).map(column => newField(node, column))
  fields.value = [...fields.value, ...additions]
}
function addFunction(field, event) {
  const aggregate = event.target.value
  if (!props.disabled && remainingFunctions(field).includes(aggregate)) field.functions.push({ aggregate, having: null })
  event.target.value = ''
}
function moveItem(list, index, delta) {
  const next = index + delta
  if (props.disabled || next < 0 || next >= list.length) return
  const [item] = list.splice(index, 1)
  list.splice(next, 0, item)
}
function previewPlan() {
  return {
    nodes: nodes.value.map(({ key, schema, name }) => ({ key, schema_name: schema, relation: name })),
    links: links.value.map(({ a, b, keepA, keepB }) => ({ a: columnRef(a), b: columnRef(b), keepA, keepB })),
    fields: projections.value.map(({ key, name, aggregate = '', having }) => ({ key, name, aggregate, having: having ? { op: having.op, value: having.value.trim() } : null })),
    groups: groups.value.map(columnRef),
    distinct: distinct.value,
    order_by: orderBy.value,
  }
}
const assistantOpen = ref(true), applyingAssistant = ref(false), undoDraft = ref(null)
const boardVersion = computed(() => JSON.stringify(previewPlan()))
const schemaRevision = ref(0)
watch(schema, () => { schemaRevision.value++ }, { flush: 'sync' })
const assistantVersion = computed(() => `${schemaRevision.value}:${boardVersion.value}`)
const assistantBusy = computed(() => applyingAssistant.value || nodes.value.some(node => node.loading))
const canUndoAssistant = computed(() => undoDraft.value?.appliedVersion === boardVersion.value)
let assistantStage
function assistantContext() {
  if (!nodes.value.length) return null
  const plan = previewPlan()
  return { ...plan, fields: plan.fields.map(field => ({ ...field, having: field.having ? { ...field.having, value: '' } : null })) }
}

function draft() {
  return JSON.parse(JSON.stringify({ nodes: nodes.value, links: links.value, fields: fields.value,
    groups: groups.value, orderBy: orderBy.value, distinct: distinct.value }))
}
function setDraft(state) {
  endMove()
  selected.value = null
  groupChoice.value = orderChoice.value = ''
  nodes.value = state.nodes
  links.value = state.links
  fields.value = state.fields
  groups.value = state.groups
  orderBy.value = state.orderBy
  distinct.value = state.distinct
}
function resetAssistantStage() {
  assistantStage?.abort()
  assistantStage = null
  applyingAssistant.value = false
  undoDraft.value = null
}
async function applyAssistant(plan, version) {
  if (!schema.value || props.disabled || assistantBusy.value || version !== assistantVersion.value ||
      !plan.nodes.every(node => node.schema_name === schema.value)) throw new Error('بوم تغییر کرده است؛ پیشنهاد تازه بگیرید.')
  const source = props.sourceId
  const controller = new AbortController()
  applyingAssistant.value = true
  assistantStage = controller
  try {
    const data = await Promise.all(plan.nodes.map(async item => {
      const existing = nodes.value.find(node => node.schema === item.schema_name && node.name === item.relation && node.ready)
      const meta = existing || await metadata(source, 'columns', controller.signal,
        { schema_name: item.schema_name, relation: item.relation, include_labels: 'true' })
      return { item, existing, meta }
    }))
    if (controller.signal.aborted || props.disabled || source !== props.sourceId || version !== assistantVersion.value) {
      throw new Error('بوم تغییر کرده است؛ پیشنهاد تازه بگیرید.')
    }
    const before = draft()
    const mapped = new Map(), positions = data.filter(row => row.existing).map(row => row.existing)
    const candidateNodes = data.map(({ item, existing, meta }) => {
      const key = ++nextCard
      let x = existing?.x, y = existing?.y
      if (!existing) {
        const slots = i => [i % 2 ? 38 : (board.value?.clientWidth || 620) - WIDTH - 38, 24 + Math.floor(i / 2) * (HEADER + LIST_MAX + PAD)]
        for (let i = 0; ; i++) {
          ;[x, y] = slots(i)
          if (!positions.some(node => Math.abs(node.x - x) < WIDTH && y < node.y + heightOf(node) && node.y < y + HEADER + LIST_MAX)) break
        }
      }
      const node = { key, alias: `t${key}`, name: item.relation, schema: item.schema_name, label: existing?.label ?? meta.relation_label,
        x, y, scroll: existing?.scroll ?? 0, columns: meta.columns, sqlSchema: existing?.sqlSchema ?? meta.sql_schema,
        sqlName: existing?.sqlName ?? meta.sql_relation, foreignKeys: existing?.foreignKeys ?? meta.foreign_keys ?? [],
        ready: true, loading: false, error: '' }
      if (!existing) positions.push(node)
      mapped.set(item.key, node)
      return node
    })
    function endpoint(ref) {
      const node = mapped.get(ref.key)
      const col = node?.columns.find(column => column.name === ref.name)
      if (!col) throw new Error('کاتالوگ تغییر کرده است؛ پیشنهاد تازه بگیرید.')
      return { key: node.key, name: col.name, kind: col.kind }
    }
    const candidateFields = new Map()
    for (const f of plan.fields) {
      const ref = endpoint(f), key = refKey(ref)
      if (!candidateFields.has(key)) candidateFields.set(key, { ...ref, functions: [] })
      if (f.aggregate) candidateFields.get(key).functions.push({ aggregate: f.aggregate, having: null })
    }
    setDraft({ nodes: candidateNodes, links: plan.links.map(link => ({ ...newLink(endpoint(link.a), endpoint(link.b)), keepA: link.keepA, keepB: link.keepB })),
      fields: [...candidateFields.values()], groups: plan.groups.map(group => columnRef(endpoint(group))),
      orderBy: (plan.order_by ?? []).map(term => ({ ...columnRef(endpoint(term)), aggregate: term.aggregate, direction: term.direction })), distinct: plan.distinct })
    undoDraft.value = { before, appliedVersion: boardVersion.value }
    tell('طرح دستیار روی بوم اعمال شد؛ برای دیدن خروجی، پیش‌نمایش را جداگانه اجرا کنید.')
  } finally {
    controller.abort()
    if (assistantStage === controller) { assistantStage = null; applyingAssistant.value = false }
  }
}
function undoAssistant() {
  if (props.disabled || assistantBusy.value || !canUndoAssistant.value) return
  setDraft(undoDraft.value.before)
  undoDraft.value = null
  tell('آخرین اعمال دستیار واگرد شد.')
}
const panelId = `query-canvas-${++nextPanelId}`
const panels = ref({ board: true, sql: true, output: true })
const weights = ref({ board: 2, sql: 1, output: 1 })
const visiblePanes = computed(() => Object.keys(panels.value).filter(key => panels.value[key]))
const paneTracks = computed(() => {
  const open = visiblePanes.value
  return Object.keys(panels.value).flatMap(key => panels.value[key]
    ? [...(open[0] === key ? [] : ['8px']), `minmax(80px, ${weights.value[key]}fr)`]
    : ['auto']).join(' ')
})
let paneDrag = null
function startPaneDrag(event, next) {
  if (event.button !== 0) return
  const handle = event.currentTarget
  const keys = visiblePanes.value
  const first = keys[keys.indexOf(next) - 1]
  if (!first) return
  const heights = Object.fromEntries(keys.map(key => [key, handle.parentElement.querySelector('.' + key + '-pane').getBoundingClientRect().height]))
  paneDrag = { first, next, heights, pointer: event.pointerId, y: event.clientY }
  handle.setPointerCapture(event.pointerId)
}
function movePaneDrag(event) {
  if (paneDrag?.pointer !== event.pointerId) return
  const { first, next, heights, y } = paneDrag
  const delta = Math.max(80 - heights[first], Math.min(heights[next] - 80, event.clientY - y))
  const scale = Object.values(heights).reduce((sum, h) => sum + h, 0) / Object.keys(heights).reduce((sum, key) => sum + weights.value[key], 0)
  for (const key of Object.keys(heights)) weights.value[key] = (heights[key] + (key === first ? delta : key === next ? -delta : 0)) / scale
}
const result = ref(null), runError = ref(''), running = ref(false)
const widths = ref([])
const columnWidth = index => widths.value[index] ?? 160
watch(() => JSON.stringify(result.value?.columns ?? null), (columns, previous) => {
  if (columns !== 'null' && columns !== previous) widths.value = []
})
let columnDrag = null
function startColumnDrag(event, index) {
  if (event.button !== 0) return
  event.currentTarget.setPointerCapture(event.pointerId)
  columnDrag = { index, pointer: event.pointerId, x: event.clientX, width: columnWidth(index) }
}
function moveColumnDrag(event) {
  if (columnDrag?.pointer !== event.pointerId) return
  widths.value[columnDrag.index] = Math.max(64, columnDrag.width + event.clientX - columnDrag.x)
}
let activeRun
function resetOutput() {
  activeRun?.abort()
  activeRun = null
  running.value = false
  result.value = null
  runError.value = ''
}
watch([editorText, editingManually, () => props.sourceId], resetOutput, { flush: 'sync' })
onBeforeUnmount(resetOutput)
async function runPreview() {
  if (props.disabled || !canPreview.value || running.value) return
  const manual = editingManually.value
  const path = `/api/admin/dashboard/queries/builder/sources/${props.sourceId}/${manual ? 'preview-sql' : 'preview'}`
  const payload = manual ? { sql: editorText.value } : previewPlan()
  resetOutput()
  const controller = new AbortController()
  activeRun = controller
  running.value = true
  try {
    const response = await apiFetch(path, {
      method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    })
    const data = await response.json().catch(() => null)
    if (manual && response.status === 404 && data?.detail === 'Not Found') throw new Error('مسیر اجرای SQL دستی پیدا نشد. بک‌اند نسخهٔ ۱۵ را نصب و دوباره راه‌اندازی کنید.')
    if (!response.ok || !data) throw new Error(typeof data?.detail === 'string' ? data.detail : 'اجرای کوئری ممکن نشد.')
    if (!controller.signal.aborted) result.value = data
  } catch (error) { if (!controller.signal.aborted) runError.value = error.message }
  finally { if (activeRun === controller) running.value = false }
}
const notice = ref(''), problem = ref(false)
const requests = new Map()
const WIDTH = 224, TITLE_HEIGHT = 60, SELECT_HEIGHT = 28, HEADER = TITLE_HEIGHT + SELECT_HEIGHT, ROW = 46, LIST_MAX = ROW * 6, PAD = 12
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
  restoreDialog.value?.close()
  manualSql.value = null
  resetAssistantStage()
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
const sortLabel = term => term.aggregate === 'COUNT_ALL' ? 'COUNT(*)' : term.aggregate === 'COUNT_DISTINCT' ? `COUNT(DISTINCT ${endpointText(term)})` : term.aggregate ? `${term.aggregate}(${endpointText(term)})` : endpointText(term)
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
      node.sqlSchema = data.sql_schema
      node.sqlName = data.sql_relation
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
  fields.value = fields.value.filter(field => field.key !== key)
  groups.value = groups.value.filter(field => field.key !== key)
  groupChoice.value = ''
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
  fields.value = []
  groups.value = []
  groupChoice.value = ''
  orderBy.value = []
  orderChoice.value = ''
  distinct.value = false
  nodes.value = []
  tell('')
}
onBeforeUnmount(() => { resetAssistantStage(); clearBoard() })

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
      <button type="button" :aria-controls="`${panelId}-assistant`" :aria-expanded="assistantOpen" @click="assistantOpen = !assistantOpen">{{ assistantOpen ? 'پنهان‌کردن دستیار' : '✦ بازکردن دستیار' }}</button>
    </div>
    <div class="layout" :class="{ 'with-assistant': assistantOpen }">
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
            <button data-action="create" type="button" :disabled="disabled" :aria-label="`افزودن ${item.name}`" @click="add(item)">+</button>
          </li>
        </ul>
      
      </aside>
      <div class="workspace" :style="{ gridTemplateRows: paneTracks }">
        <section class="sized-pane board-pane">
          <header class="bar pane-header">
            <strong>بوم اتصال</strong>
            <div class="bar">
              <button v-show="panels.board" type="button" :disabled="disabled || !nodes.length" @click="clearBoard">پاک‌کردن بوم</button>
              <button type="button" class="pane-toggle" :aria-expanded="panels.board" :aria-controls="`${panelId}-board`"
                :aria-label="panels.board ? 'جمع‌کردن بوم اتصال' : 'بازکردن بوم اتصال'" @click="panels.board = !panels.board">{{ panels.board ? '−' : '+' }}</button>
            </div>
          </header>
        <div v-show="panels.board" :id="`${panelId}-board`" ref="viewport" class="board-scroll pane-body" dir="ltr" tabindex="0" aria-label="ناحیهٔ پیمایش بوم">
          <div ref="board" class="board" :class="{ over }" :style="{ height: `${boardHeight}px`, minWidth: `${boardWidth}px` }" @dragover="dragOver" @drop="drop" @dragleave.self="over = false">
            <div v-if="!nodes.length" class="empty" dir="rtl">بوم خالی است؛ یک جدول یا ویو اضافه کنید.</div>
            <svg class="wires" aria-hidden="true"><path v-for="link in links" :key="link.id" :class="joinStyle(link)" :d="wire(link)" /></svg>
            <article v-for="node in nodes" :key="node.key" class="node" :class="{ moving: moving === node.key }" :style="{ left: `${node.x}px`, top: `${node.y}px`, '--title-height': `${TITLE_HEIGHT}px`, '--select-height': `${SELECT_HEIGHT}px`, '--row-height': `${ROW}px`, '--list-max': `${LIST_MAX}px` }" :aria-label="cardLabel(node)">
              <div class="node-head">
                <button type="button" class="handle" :disabled="disabled" :aria-label="`جابه‌جایی ${cardLabel(node)} با کلیدهای جهت‌نما`" :title="tooltip(cardLabel(node), relationTitle(node))"
                  @pointerdown="startMove($event, node)" @pointermove="move($event, node)" @pointerup="endMove" @pointercancel="endMove" @lostpointercapture="endMove" @keydown="keyboardMove($event, node)">
                  <bdi v-if="relationTitle(node) && relationTitle(node) !== node.name" class="relation-title">{{ relationTitle(node) }}</bdi>
                  <code>{{ node.name }}</code><small>{{ node.alias }} · {{ node.schema }}</small>
                </button>
                <button data-action="delete" type="button" :disabled="disabled" :aria-label="`حذف ${cardLabel(node)}`" @click="removeNode(node.key)">×</button>
              </div>
              <label class="pick-all" dir="rtl">
                <input type="checkbox" class="pick-field" :disabled="disabled || node.loading || !!node.error || !node.columns.length"
                  :checked="node.columns.length > 0 && pickedCount(node) === node.columns.length"
                  :indeterminate.prop="pickedCount(node) > 0 && pickedCount(node) < node.columns.length"
                  :aria-label="`انتخاب همهٔ فیلدهای ${cardLabel(node)}`" @change="toggleAllFields(node, $event.target.checked)">
                همهٔ فیلدها
              </label>
              <div v-if="node.loading" class="node-message" dir="rtl" role="status">در حال خواندن ستون‌ها…</div>
              <div v-else-if="node.error" class="node-message" dir="rtl"><small role="alert" class="error">{{ node.error }}</small><button type="button" :disabled="disabled" @click="loadColumns(node)">تلاش دوباره</button></div>
              <div v-else-if="!node.columns.length" class="node-message" dir="rtl">ستونی پیدا نشد.</div>
              <div v-else class="columns" @scroll.passive="node.scroll = $event.currentTarget.scrollTop">
                <div v-for="column in node.columns" :key="column.name" class="column-row">
                  <input type="checkbox" class="pick-field" :disabled="disabled" :checked="pickedByNode.get(node.key)?.has(column.name) ?? false"
                    :aria-label="`افزودن ${node.alias}.${column.name} به SELECT`" :title="`انتخاب ${node.alias}.${column.name} برای خروجی`"
                    @change="toggleField(node, column, $event.target.checked)">
                  <button type="button" class="column" :class="{ connected: columnEndpoints(node, column).length }"
                    :disabled="disabled || column.kind === 'other'" :title="tooltip(column.name, [columnTitle(column), column.kind === 'other' ? 'اتصال برای این نوع پشتیبانی نمی‌شود.' : ''].filter(Boolean).join('\n'))"
                    :aria-pressed="same(selected, { key: node.key, name: column.name })" @click="selectColumn(node, column)">
                    <span class="dot" aria-hidden="true"></span>
                    <span class="column-text"><bdi v-if="columnTitle(column) && columnTitle(column) !== column.name" class="column-title">{{ columnTitle(column) }}</bdi><code>{{ column.name }}</code></span>
                    <small dir="rtl">{{ kindLabel[column.kind] }}</small>
                  </button>
                  <div v-if="columnEndpoints(node, column).length" class="join-controls">
                    <button data-action="delete" v-for="{ link, peer } in columnEndpoints(node, column)" :key="'remove-' + link.id" type="button" :disabled="disabled" :title="'حذف اتصال با ' + endpointText(peer)" :aria-label="'حذف اتصال با ' + endpointText(peer)" @click="links = links.filter(item => item.id !== link.id)">×</button>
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
        </section>
        <div v-if="panels.board && panels.sql" class="pane-divider" role="separator" aria-label="تغییر ارتفاع بوم و متن کوئری" @pointerdown.prevent="startPaneDrag($event, 'sql')" @pointermove="movePaneDrag" @lostpointercapture="paneDrag = null"></div>
        <section class="sized-pane sql-pane">
          <header class="bar pane-header">
            <strong>متن کوئری</strong>
            <div class="bar">
              <template v-if="panels.sql">
                <button v-if="editingManually" type="button" class="sql-action" :disabled="disabled"
                  aria-label="بازگشت به SQL بوم" title="بازگشت به SQL بوم" @click="requestRestoreCanvasSql">
                  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9 14 4 9l5-5M4 9h10a5 5 0 0 1 0 10h-3" />
                  </svg>
                </button>
                <button type="button" class="sql-action" :disabled="disabled || !editorText.trim()"
                  aria-label="انتقال SQL به فرم" title="انتقال SQL به فرم" @click="emit('apply-sql', editorText)">
                  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M11 8V5a2 2 0 0 1 2-2h4l4 4v12a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-3M17 3v4h4M3 12h12m-3-3 3 3-3 3" />
                  </svg>
                </button>
              </template>
              <button type="button" class="pane-toggle" :aria-expanded="panels.sql" :aria-controls="`${panelId}-sql`"
                :aria-label="panels.sql ? 'جمع‌کردن متن کوئری' : 'بازکردن متن کوئری'" @click="panels.sql = !panels.sql">{{ panels.sql ? '−' : '+' }}</button>
            </div>
          </header>
          <div v-show="panels.sql" :id="`${panelId}-sql`" class="details pane-body">
          <p class="status" :class="{ error: problem }" role="status">{{ notice || 'برای اتصال، یک ستون از هر کارت انتخاب کنید.' }} <code v-if="selected" dir="ltr">{{ endpointText(selected) }}</code></p>
          <p v-if="editingManually" role="status">متن در حالت دستی است؛ تغییرات بوم آن را بازنویسی نمی‌کند. برای استفاده از متن دستی آن را به فرم منتقل کنید.</p>
          <label class="distinct-toggle"><input v-model="distinct" type="checkbox" :disabled="disabled"> SELECT DISTINCT — حذف ردیف‌های تکراری، بدون نیاز به تابع</label>
          <details class="query-controls">
            <summary>ستون‌های خروجی، توابع، GROUP BY و HAVING</summary>
            <p>برای انتخاب خروجی کنار ستون تیک بزنید؛ کلیک روی نام ستون همچنان برای اتصال است. اگر تیکی نباشد، خروجی عادی همهٔ ستون‌هاست.</p>
            <div class="clause-row">
              <label>ستون GROUP BY
                <select v-model="groupChoice" :disabled="disabled || !groupOptions.length" dir="ltr">
                  <option value="">—</option>
                  <option v-for="field in groupOptions" :key="refKey(field)" :value="refKey(field)">{{ endpointText(field) }}</option>
                </select>
              </label>
              <button data-action="create" type="button" :disabled="disabled || !groupChoice" @click="addGroup">افزودن به GROUP BY</button>
              <button v-for="(group, index) in groups" :key="refKey(group)" type="button" :disabled="disabled" :aria-label="`حذف ${endpointText(group)} از GROUP BY`" @click="groups.splice(index, 1)"><bdi>{{ endpointText(group) }}</bdi> ×</button>
            </div>
            <p v-if="fields.length">ترتیب این فهرست فقط ترتیب ستون‌های خروجی را مشخص می‌کند.</p>
            <div v-for="(field, index) in fields" :key="refKey(field)" class="field-settings">
              <div class="clause-row">
                <code dir="ltr">{{ endpointText(field) }}</code>
                <button type="button" :disabled="disabled || index === 0" :aria-label="`انتقال ${endpointText(field)} به بالا`" @click="moveItem(fields, index, -1)">↑</button>
                <button type="button" :disabled="disabled || index === fields.length - 1" :aria-label="`انتقال ${endpointText(field)} به پایین`" @click="moveItem(fields, index, 1)">↓</button>
                <label>افزودن تابع
                  <select :disabled="disabled || !remainingFunctions(field).length" @change="addFunction(field, $event)">
                    <option value="">انتخاب تابع…</option>
                    <option v-for="aggregate in remainingFunctions(field)" :key="aggregate" :value="aggregate">{{ aggregateLabel(aggregate) }}</option>
                  </select>
                </label>
                <small v-if="field.functions.length && groupedField(field)">ستون اصلی کنار نتیجهٔ توابع می‌ماند.</small>
              </div>
              <div v-for="(fn, fnIndex) in field.functions" :key="fn.aggregate" class="clause-row">
                <code dir="ltr">{{ aggregateLabel(fn.aggregate) }}</code>
                <button data-action="delete" type="button" :disabled="disabled" :aria-label="`حذف تابع ${aggregateLabel(fn.aggregate)}`" @click="field.functions.splice(fnIndex, 1)">×</button>
                <label v-if="canHaveCondition(fn.aggregate, field.kind)">
                  <input type="checkbox" :checked="!!fn.having" :disabled="disabled" @change="fn.having = $event.target.checked ? { op: '>', value: '' } : null"> شرط HAVING
                </label>
                <template v-if="fn.having">
                  <select v-model="fn.having.op" dir="ltr" aria-label="عملگر HAVING" :disabled="disabled">
                    <option v-for="operator in ['=', '<>', '>', '>=', '<', '<=']" :key="operator" :value="operator">{{ operator }}</option>
                  </select>
                  <input v-model="fn.having.value" dir="ltr" inputmode="decimal" aria-label="مقدار شرط HAVING" placeholder="100" maxlength="30" :disabled="disabled">
                </template>
              </div>
            </div>
          </details>
          <details class="query-controls">
            <summary>مرتب‌سازی مستقل (ORDER BY)</summary>
            <p>خود ستون یا نتیجهٔ یکی از توابع را انتخاب کنید. ردیف بالاتر اولویت بیشتری دارد.</p>
            <p v-if="distinct && fields.length">با SELECT DISTINCT فقط می‌توان بر اساس عبارت‌های موجود در خروجی مرتب کرد.</p>
            <div class="clause-row">
              <label>عبارت مرتب‌سازی
                <select v-model="orderChoice" aria-label="عبارت مرتب‌سازی" :disabled="disabled || !availableSorts.length" dir="ltr">
                  <option value="">—</option>
                  <option v-for="term in availableSorts" :key="projectionKey(term)" :value="projectionKey(term)">{{ sortLabel(term) }}</option>
                </select>
              </label>
              <button data-action="create" type="button" :disabled="disabled || !orderChoice" @click="addSort">افزودن به ORDER BY</button>
            </div>
            <div v-for="(term, index) in orderBy" :key="projectionKey(term)" class="clause-row field-settings">
              <code dir="ltr">{{ sortLabel(term) }}</code>
              <select v-model="term.direction" aria-label="جهت مرتب‌سازی" :disabled="disabled">
                <option value="ASC">صعودی (ASC)</option><option value="DESC">نزولی (DESC)</option>
              </select>
              <button type="button" :disabled="disabled || index === 0" :aria-label="`افزایش اولویت ${sortLabel(term)}`" @click="moveItem(orderBy, index, -1)">↑</button>
              <button type="button" :disabled="disabled || index === orderBy.length - 1" :aria-label="`کاهش اولویت ${sortLabel(term)}`" @click="moveItem(orderBy, index, 1)">↓</button>
              <button data-action="delete" type="button" :disabled="disabled" :aria-label="`حذف مرتب‌سازی ${sortLabel(term)}`" @click="orderBy.splice(index, 1)">×</button>
            </div>
          </details>
          <p v-if="!editingManually && sql.startsWith('--')" class="error" role="alert">{{ sql.slice(3) }}</p>
          <SqlCanvasEditor v-model="editorText" :readonly="disabled" />
          </div>
        </section>
        <div v-if="panels.output && (panels.board || panels.sql)" class="pane-divider" role="separator" aria-label="تغییر ارتفاع خروجی کوئری" @pointerdown.prevent="startPaneDrag($event, 'output')" @pointermove="movePaneDrag" @lostpointercapture="paneDrag = null"></div>
        <section class="sized-pane output-pane">
          <header class="bar pane-header">
            <strong>خروجی کوئری</strong>
            <div class="bar">
              <button v-show="panels.output" type="button" :disabled="disabled || !canPreview || running" @click="runPreview">{{ running ? 'در حال اجرا…' : 'اجرای کوئری' }}</button>
              <button type="button" class="pane-toggle" :aria-expanded="panels.output" :aria-controls="`${panelId}-output`"
                :aria-label="panels.output ? 'جمع‌کردن خروجی کوئری' : 'بازکردن خروجی کوئری'" @click="panels.output = !panels.output">{{ panels.output ? '−' : '+' }}</button>
            </div>
          </header>
          <div v-show="panels.output" :id="`${panelId}-output`" class="details pane-body">
          <p v-if="editingManually">متن فعلی ویرایشگر برای پیش‌نمایش اجرا می‌شود؛ گزارش ذخیره نمی‌شود.</p>
          <p v-if="runError" role="alert">{{ runError }}</p>
          <template v-else-if="result">
            <p>{{ result.rows.length }} ردیف{{ result.more ? ' اول' : '' }}</p>
            <div class="result-scroll" dir="ltr"><table class="result-grid" :style="{ width: result.columns.reduce((sum, _, index) => sum + columnWidth(index), 0) + 'px' }">
              <colgroup><col v-for="(_, index) in result.columns" :key="index" :style="{ width: columnWidth(index) + 'px' }" /></colgroup>
              <thead><tr><th v-for="(column, index) in result.columns" :key="index" scope="col">
                <span :title="column">{{ column }}</span>
                <span class="column-grip" role="separator" tabindex="0" aria-orientation="vertical" :aria-label="'عرض ستون ' + column" :aria-valuenow="columnWidth(index)" aria-valuemin="64"
                  @pointerdown.prevent="startColumnDrag($event, index)" @pointermove="moveColumnDrag" @lostpointercapture="columnDrag = null"
                  @keydown.left.prevent="widths[index] = Math.max(64, columnWidth(index) - 16)" @keydown.right.prevent="widths[index] = columnWidth(index) + 16"></span>
              </th></tr></thead>
              <tbody><tr v-for="(row, index) in result.rows" :key="index"><td v-for="(value, col) in row" :key="col" :title="String(value ?? 'NULL')"><bdi>{{ value ?? 'NULL' }}</bdi></td></tr></tbody>
            </table></div>
          </template>
          <p v-else>برای دیدن حداکثر ۱۰۰ ردیف، کوئری را اجرا کنید.</p>
          </div>
        </section>
      </div>
      <CanvasAssistant v-show="assistantOpen" :panel-id="`${panelId}-assistant`" :source-id="sourceId"
        :schema-name="schema" :version="assistantVersion" :current="assistantContext" :apply-plan="applyAssistant" :populated="!!nodes.length"
        :manual="editingManually" :busy="assistantBusy" :disabled="disabled" :can-undo="canUndoAssistant" @undo="undoAssistant" />
    </div>
    <dialog ref="restoreDialog" class="restore-dialog" dir="rtl"
      :aria-labelledby="`${panelId}-restore-title`" :aria-describedby="`${panelId}-restore-info`">
      <h2 :id="`${panelId}-restore-title`">بازگشت به SQL بوم</h2>
      <p :id="`${panelId}-restore-info`">متن دستی کنار گذاشته شود و SQL بوم جای آن را بگیرد؟</p>
      <div class="restore-actions">
        <button type="button" autofocus @click="restoreDialog?.close()">انصراف</button>
        <button type="button" class="restore-confirm" :disabled="disabled" @click="confirmRestoreCanvasSql">جایگزینی با SQL بوم</button>
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.canvas { --panel: #201d2a; --line: #473d59; --text: #f5efff; --muted: #c9bddc; --active: #a9f0d8; color: var(--text); color-scheme: dark; container-type: inline-size; min-height: 100%; display: flex; flex-direction: column; }
.intro { margin-block-end: .35rem; display: flex; align-items: center; justify-content: space-between; gap: .4rem .75rem; flex-wrap: wrap; }
.canvas p { font-size: .82rem; color: var(--muted); margin-block: .45rem; }
.layout { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(170px, 265px) minmax(0, 1fr); gap: .75rem; align-items: stretch; }
.library, .workspace { border: 1px solid var(--line); border-radius: 12px; background: var(--panel); min-width: 0; }
.library, .details { padding: .75rem; }
.workspace, .library { display: flex; flex-direction: column; }
.workspace { overflow: hidden; }
.canvas { height: 100%; }
.workspace { display: grid; grid-template-columns: minmax(0, 1fr); min-height: 0; overflow-y: auto; align-content: start; }
.pane-divider { cursor: row-resize; touch-action: none; user-select: none; background: linear-gradient(transparent 3px, #796e89 3px 5px, transparent 5px); }
.library { min-height: 0; overflow-y: auto; }
.sized-pane { display: flex; flex-direction: column; min-height: 0; min-width: 0; }
.pane-header { flex: none; padding: .4rem .75rem; background: #292235; border-block-end: 1px solid var(--line); }
.pane-body { flex: 1 1 0; min-height: 0; overflow: auto; }
.sql-pane .details { display: flex; flex-direction: column; }
.sql-pane .details > :not(.sql-editor) { flex: none; }
.canvas .pane-toggle, .canvas .sql-action { width: 2rem; height: 1.85rem; padding: 0; }
.canvas .pane-toggle { font-size: 1.15rem; line-height: 1; }
.canvas .sql-action { display: inline-grid; place-items: center; }
.sql-action svg { width: 1.1rem; height: 1.1rem; }
.distinct-toggle { display: block; margin-block: .4rem; font-size: .85rem; }
.query-controls { margin-block: .45rem; border: 1px solid var(--line); border-radius: 7px; padding: .45rem; font-size: .8rem; }
.query-controls summary { cursor: pointer; color: var(--active); }
.clause-row { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem; margin-block-start: .4rem; }
.field-settings { border-block-start: 1px solid var(--line); padding-block-start: .4rem; }
.field-settings code { overflow-wrap: anywhere; }
.field-settings input:not([type=checkbox]) { width: 7rem; }
.canvas .pick-field { flex: none; align-self: center; margin: 0 0 0 5px; width: 15px; height: 15px; accent-color: var(--active); }
.output-pane th, .output-pane td { padding: .3rem .55rem; border: 1px solid var(--line); white-space: nowrap; }
.result-scroll { overflow-x: auto; }
.result-grid { table-layout: fixed; text-align: left; border-collapse: collapse; }
.result-grid th, .result-grid td { overflow: hidden; text-overflow: ellipsis; text-align: left; }
.result-grid th { position: relative; background: #22475a; color: #e2f6ff; }
.result-grid td { background: #262434; color: #f4f0fa; }
.result-grid tr:nth-child(even) td { background: #333044; }
.column-grip { position: absolute; inset: 0 0 0 auto; width: 9px; cursor: col-resize; touch-action: none; border-right: 2px solid #73afc2; }
.library { overflow-wrap: anywhere; }
.bar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .4rem; }
.canvas button, .canvas select, .canvas input { color: inherit; border: 1px solid #554667; border-radius: 7px; background: #332944; padding: .23rem .5rem; font-size: .8rem; }
.canvas button:not(:disabled) { cursor: pointer; }
.canvas button:hover:not(:disabled) { background: #473662; }
.canvas button:disabled, .canvas select:disabled { opacity: .55; }
.canvas :focus-visible { outline: 2px solid var(--active); outline-offset: -2px; }
.restore-dialog { position: fixed; inset: 0; margin: auto; width: min(28rem, calc(100% - 2rem)); max-height: calc(100% - 2rem); overflow: auto; box-sizing: border-box; padding: 1.15rem; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); color: var(--text); box-shadow: 0 16px 48px #10091b99; }
.restore-dialog::backdrop { background: rgb(10 7 17 / 65%); }
.restore-dialog h2 { margin: 0 0 .55rem; font-size: 1rem; font-weight: 700; }
.restore-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: .45rem; margin-block-start: 1rem; }
.canvas .restore-confirm { background: #175b51; border-color: #65c6af; }
.canvas .restore-confirm:hover:not(:disabled) { background: #216e62; }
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
.board-scroll { border-block-end: 1px solid var(--line); }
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
.node-head { height: var(--title-height); box-sizing: border-box; display: flex; align-items: center; gap: 5px; padding: 3px 6px; background: #3b2c53; }
.pick-all { display: flex; align-items: center; gap: .35rem; padding-inline: .45rem; height: var(--select-height); box-sizing: border-box; background: #332745; border-block-end: 1px solid var(--line); font-size: .73rem; }
.canvas .pick-all .pick-field { margin: 0; }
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
.layout.with-assistant { grid-template-columns: minmax(150px, 19%) minmax(0, 1fr) minmax(200px, 24%); }
@container (max-width: 900px) {
  .layout.with-assistant { grid-template-columns: minmax(170px, 26%) minmax(0, 1fr); grid-template-rows: minmax(360px, 1fr) auto; overflow: auto; }
  .layout.with-assistant > .assistant { grid-column: 1 / -1; }
}
@container (max-width: 690px) {
  .layout { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(230px, 1fr); }
  .layout.with-assistant { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(360px, 1fr) auto; }
  .library { max-height: 32dvh; }
  .relations { max-height: 135px; }
}
</style>
