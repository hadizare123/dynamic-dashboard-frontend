import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { fetchArchiveTree, documentUrl } from '../api/documentsApi'

const insertionDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
})

export function useArchive({ pdf = false } = {}) {
const personnelSearch = ref(''), treePage = ref(1), treePages = ref(1), total = ref(0), treeVersion = ref(0)
let requestId = 0, searchTimer
const submitted = ref('')
function findPersonnel() {
  if (pdf) return
  submitted.value = personnelSearch.value.trim()
  search.value = ''
  kind.value = 'all'
  return load(1)
}
const nodes = ref([]), search = ref(''), kind = ref('all'), selected = ref(null)
const loading = ref(false), error = ref(''), demo = ref(false), viewer = ref(null), activeFile = ref(null), failed = ref({}), page = ref(1)
const normalize = text => String(text).toLowerCase().replace(/[۰-۹]/g, c => String(c.charCodeAt(0)-1776)).replaceAll('ي','ی').replaceAll('ك','ک')
const needle = computed(() => normalize(search.value.trim()))
function matches(node) {
  const fields = [node.name, node.category?.title, node.personnel_number, node.tag_code, node.user_id, node.insertedLabel]
  if (pdf) fields.push(node.path)
  return (!needle.value || fields.some(value => value != null && normalize(value).includes(needle.value))) &&
    (kind.value === 'all' || (kind.value === 'pdf' ? node.extension === 'pdf' : node.extension !== 'pdf'))
}
function filterTree(items) { return items.flatMap(node => {
  if (node.kind === 'file') return matches(node) ? [node] : []
  if (node.loaded === false) return [node]
  const children = filterTree(node.children)
  return children.length || (!pdf && !needle.value && kind.value === 'all') ? [{...node, children}] : []
}) }
const filteredTree = computed(() => filterTree(nodes.value))
function flatten(items) { return items.flatMap(node => node.kind === 'file' ? [node] : flatten(node.children)) }
const files = computed(() => flatten(nodes.value).filter(node => matches(node) && (!selected.value || node.path.startsWith(selected.value.path + '/'))))
watch([search, kind, selected], () => { page.value = 1 })
const pages = computed(() => Math.max(1, Math.ceil(files.value.length/48)))
watch(pages, count => { page.value = Math.min(page.value, count) })
const visible = computed(() => files.value.slice((page.value-1)*48,page.value*48))
const url = (file, type) => documentUrl(file, type, pdf)
async function load(targetPage = treePage.value) {
  const id = ++requestId
  if (!pdf) {
    nodes.value = []
    selected.value = null
    total.value = 0
    treePages.value = 1
    loading.value = false
    error.value = ''
    if (!submitted.value) return
  }
  if (typeof targetPage !== 'number') targetPage = treePage.value
  loading.value = true; error.value = ''
  try {
    const data = await fetchArchiveTree({ page: targetPage, page_size: 50, search: pdf ? personnelSearch.value : submitted.value }, pdf)
    if (id !== requestId) return
    nodes.value = data.nodes; demo.value = data.demo
    treePage.value = data.page; treePages.value = data.pages; total.value = data.total
    selected.value = null; page.value = 1; failed.value = {}; treeVersion.value++
    if (!pdf && nodes.value.length) {
      selected.value = nodes.value[0]
      await expand(selected.value)
    }
  } catch(e) { if (id === requestId) error.value = e.message }
  finally { if (id === requestId) loading.value = false }
}
function removeNode(path) {
  function remove(items) {
    const index = items.findIndex(node => node.path === path || (node.kind === 'folder' && path.startsWith(node.path + '/')))
    if (index < 0) return
    const node = items[index]
    if (node.path !== path) {
      remove(node.children)
      if (!pdf || node.loaded === false || node.children.length) return
    }
    items.splice(index, 1)
    if (selected.value?.path === node.path || selected.value?.path.startsWith(node.path + '/')) selected.value = null
  }
  const before = nodes.value.length
  remove(nodes.value)
  if (nodes.value.length < before) {
    total.value = Math.max(0, total.value - (before - nodes.value.length))
    treePages.value = Math.max(1, Math.ceil(total.value / 50))
    if (treePage.value > treePages.value) void load(treePages.value)
  }
}
function hideFile(path) {
  // Drop older requests, not the path permanently: a new PDF may reuse its name.
  ++requestId
  loading.value = false
  removeNode(path)
}
async function openFile(file) {
  activeFile.value = file
  await nextTick()
  if (viewer.value && !viewer.value.open) viewer.value.showModal()
}
async function expand(node) {
  if (node.loaded !== false || node.loading) return
  const id = requestId
  node.loading = true; error.value = ''
  try {
    const data = await fetchArchiveTree({ path: node.path }, pdf)
    if (id === requestId) {
      if (!pdf) {
        for (const file of flatten(data.nodes)) {
          if (file.inserted_at) file.insertedLabel = insertionDate.format(new Date(file.inserted_at))
        }
      }
      node.children = data.nodes; node.loaded = true
      if (pdf && !node.children.length) removeNode(node.path)
    }
  } catch (e) { if (id === requestId) error.value = e.message }
  finally { node.loading = false }
}
function choose(node) { if (node.kind === 'file') openFile(node); else { selected.value = node; expand(node) } }
if (pdf) watch(personnelSearch, () => {
  ++requestId; clearTimeout(searchTimer)
  searchTimer = setTimeout(() => load(1), 300)
})
onUnmounted(() => { clearTimeout(searchTimer); ++requestId })
function close() { viewer.value.close(); activeFile.value = null }
if (pdf) onMounted(load)

return { submitted, findPersonnel, personnelSearch, treePage, treePages, total, treeVersion, expand, openFile, nodes, search, kind, selected, loading, error, demo, viewer, activeFile, failed, page, needle, filteredTree, files, pages, visible, url, load, choose, close, hideFile }
}
