import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { fetchArchiveTree, documentUrl } from '../api/documentsApi'

export function useArchive() {
const personnelSearch = ref(''), treePage = ref(1), treePages = ref(1), total = ref(0)
let requestId = 0, searchTimer
const nodes = ref([]), search = ref(''), kind = ref('all'), selected = ref(null)
const loading = ref(false), error = ref(''), demo = ref(false), viewer = ref(null), activeFile = ref(null), failed = ref({}), page = ref(1)
const normalize = text => String(text).toLowerCase().replace(/[۰-۹]/g, c => String(c.charCodeAt(0)-1776)).replaceAll('ي','ی').replaceAll('ك','ک')
const needle = computed(() => normalize(search.value.trim()))
function matches(node) { return (!needle.value || normalize(node.path).includes(needle.value)) && (kind.value === 'all' || (kind.value === 'pdf' ? node.extension === 'pdf' : node.extension !== 'pdf')) }
function filterTree(items) { return items.flatMap(node => {
  if (node.kind === 'file') return matches(node) ? [node] : []
  if (node.loaded === false) return [node]
  const children = filterTree(node.children)
  return children.length || (!needle.value && kind.value === 'all') ? [{...node, children}] : []
}) }
const filteredTree = computed(() => filterTree(nodes.value))
function flatten(items) { return items.flatMap(node => node.kind === 'file' ? [node] : flatten(node.children)) }
const files = computed(() => flatten(nodes.value).filter(node => matches(node) && (!selected.value || node.path.startsWith(selected.value.path + '/'))))
watch([search, kind, selected], () => { page.value = 1 })
const pages = computed(() => Math.max(1, Math.ceil(files.value.length/48)))
const visible = computed(() => files.value.slice((page.value-1)*48,page.value*48))
const url = documentUrl
async function load(targetPage = treePage.value) {
  const id = ++requestId
  if (typeof targetPage !== 'number') targetPage = treePage.value
  loading.value = true; error.value = ''
  try {
    const data = await fetchArchiveTree({ page: targetPage, page_size: 50, search: personnelSearch.value });
    if (id !== requestId) return
    nodes.value = data.nodes; demo.value = data.demo
    treePage.value = data.page; treePages.value = data.pages; total.value = data.total
    selected.value = null; page.value = 1; failed.value = {}
  } catch(e) { if (id === requestId) error.value = e.message }
  finally { if (id === requestId) loading.value = false }
}
async function openFile(file) { activeFile.value = file; await nextTick(); viewer.value.showModal() }
async function expand(node) {
  if (node.loaded !== false || node.loading) return
  node.loading = true; error.value = ''
  try {
    const data = await fetchArchiveTree({ path: node.path })
    node.children = data.nodes; node.loaded = true
  } catch (e) { error.value = e.message }
  finally { node.loading = false }
}
function choose(node) { if (node.kind === 'file') openFile(node); else { selected.value = node; expand(node) } }
watch(personnelSearch, () => {
  ++requestId; clearTimeout(searchTimer)
  searchTimer = setTimeout(() => load(1), 300)
})
onUnmounted(() => { clearTimeout(searchTimer); ++requestId })
function close() { viewer.value.close(); activeFile.value = null }
onMounted(load)

return { personnelSearch, treePage, treePages, total, expand, openFile, nodes, search, kind, selected, loading, error, demo, viewer, activeFile, failed, page, needle, filteredTree, files, pages, visible, url, load, choose, close }
}
