<script setup>
import { ref, watch } from 'vue'
import ArchiveCategoryIcon, { categoryIcons } from './ArchiveCategoryIcon.vue'
const props = defineProps({ nodes: Array, selected: String, searching: Boolean, plainIcons: Boolean, iconOnly: Boolean, canOpen: Boolean })
const emit = defineEmits(['select', 'expand'])
function nodeIcon(node) {
  if (node.kind !== 'folder') return 'file'
  if (props.plainIcons) return 'folder'
  if (!node.path.includes('/')) return 'personnel'
  const topic = node.name.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\u200c_-]+/g, '')
  if (/تحصیل|آموزش/.test(topic)) return 'education'
  if (topic.includes('شناسنامه')) return 'book'
  if (/کارتملی|کدملی/.test(topic)) return 'id-card'
  return 'folder'
}
const expanded = ref(new Map())
const isOpen = node => expanded.value.get(node.path) ?? (props.searching && node.loaded !== false)
function toggle(node) {
  const open = !isOpen(node)
  expanded.value.set(node.path, open)
  if (open) {
    emit('expand', node)
    if (props.iconOnly) emit('select', node)
  }
}
function select(node) {
  if (node.kind === 'file' && !props.canOpen) return
  if (props.iconOnly) {
    emit('select', node)
    return
  }
  if (node.kind === 'folder') {
    toggle(node)
    if (!isOpen(node)) return
  }
  emit('select', node)
}
watch(() => props.searching, () => expanded.value.clear())
</script>
<template>
  <ul class="space-y-1">
    <li v-for="node in nodes" :key="node.path">
      <div class="flex items-center rounded-lg hover:bg-white/5" :class="selected === node.path ? 'bg-violet-500/20 text-violet-200' : ''">
        <button v-if="node.kind === 'folder'" type="button" :aria-expanded="isOpen(node)" :aria-label="'باز و بسته کردن ' + node.name" class="p-2" @click="toggle(node)">{{ isOpen(node) ? '⌄' : '‹' }}</button>
        <span v-else class="px-2 text-slate-500" aria-hidden="true">·</span>
        <button type="button" :disabled="node.kind === 'file' && !canOpen" @vue:mounted="iconOnly && selected === node.path && $event.el.focus()" class="min-w-0 flex-1 break-words py-2 text-right text-sm" :title="!plainIcons ? node.category?.title : undefined" :aria-expanded="!iconOnly && node.kind === 'folder' ? isOpen(node) : undefined" @click="select(node)">
          <ArchiveCategoryIcon v-if="!plainIcons && categoryIcons.has(node.category?.icon_key)" :name="node.category.icon_key" class="inline-block h-5 w-6 align-middle text-sky-300" :class="{ 'archive-folder-icon': node.kind === 'folder' }" />
          <svg v-else-if="nodeIcon(node) === 'id-card'" aria-hidden="true" class="inline-block h-5 w-6 align-middle" :class="{ 'archive-folder-icon': node.kind === 'folder' }" viewBox="0 0 24 18">
            <rect x="1" y="1" width="22" height="16" rx="3" fill="#bae6fd" />
            <circle cx="7" cy="7" r="2" fill="#0c4a6e" />
            <path d="M4 13q3-6 6 0ZM13 7h7M13 11h5" fill="#0c4a6e" stroke="#0c4a6e" stroke-width="1.5" stroke-linecap="round" />
          </svg>
          <svg v-else aria-hidden="true" class="inline-block h-5 w-6 align-middle" :class="node.kind === 'folder' ? 'archive-folder-icon' : 'archive-file-icon'" viewBox="0 0 24 24">
            <g v-if="nodeIcon(node) === 'personnel'">
              <rect x="4" y="4" width="16" height="19" rx="3" fill="#dbeafe"/>
              <rect x="9" y="1" width="6" height="5" rx="1.5" fill="#93c5fd" stroke="#1e3a8a"/>
              <circle cx="12" cy="10" r="2.6" fill="#1e3a8a"/>
              <path d="M6.5 19q0-5 4-5.5l1.5 3 1.5-3q4 .5 4 5.5Z" fill="#1e3a8a"/>
            </g>
            <g v-else-if="nodeIcon(node) === 'education'" fill="#c4b5fd">
              <path d="m1 9 11-5 11 5-11 5Z M5 13l7 3 7-3v4q-7 6-14 0Z"/>
              <path d="M22 10v7" stroke="#ddd6fe" stroke-width="2"/>
            </g>
            <g v-else-if="nodeIcon(node) === 'book'" fill="#a7f3d0">
              <path d="M2 4q5-1 9 2v15q-4-3-9-2ZM22 4q-5-1-9 2v15q4-3 9-2Z"/>
            </g>
            <path v-else-if="nodeIcon(node) === 'folder'" fill="#fde68a" d="M2 6q0-2 2-2h6l2 3h8q2 0 2 2v2H5l-3 8ZM5 12h18l-3 8H3Z"/>
            <g v-else fill="#fff">
              <path d="M5 2h9l5 5v15H5Z"/>
              <path d="M8 12h8m-8 4h6" stroke="#475569" stroke-width="1.5"/>
            </g>
          </svg>
          {{ node.name ?? (node.kind === 'file' ? 'سند' : 'پوشه') }}
        </button>
      </div>
      <p v-if="node.loading && isOpen(node)" class="p-2 text-xs text-slate-400">در حال بارگذاری…</p>
      <ArchiveBranch v-if="node.kind === 'folder' && isOpen(node)" class="mr-3 border-r border-white/10 pr-2" :nodes="node.children" :selected="selected" :searching="searching" :plain-icons="plainIcons" :icon-only="iconOnly" :can-open="canOpen" @select="$emit('select', $event)" @expand="$emit('expand', $event)" />
    </li>
  </ul>
</template>
