<script setup>
import { ref, watch } from 'vue'
const props = defineProps({ nodes: Array, selected: String, searching: Boolean })
const emit = defineEmits(['select', 'expand'])
function toggle(node) { expanded.value[node.path] = !expanded.value[node.path]; if (expanded.value[node.path]) emit('expand', node) }
const expanded = ref({})
watch(() => props.searching, value => { if (value) expanded.value = {} })
</script>
<template>
  <ul class="space-y-1">
    <li v-for="node in nodes" :key="node.path">
      <div class="flex items-center rounded-lg hover:bg-white/5" :class="selected === node.path ? 'bg-violet-500/20 text-violet-200' : ''">
        <button v-if="node.kind === 'folder'" type="button" :aria-expanded="searching || !!expanded[node.path]" :aria-label="'باز و بسته کردن ' + node.name" class="p-2" @click="toggle(node)">{{ searching || expanded[node.path] ? '⌄' : '‹' }}</button>
        <span v-else class="px-2 text-slate-500" aria-hidden="true">·</span>
        <button type="button" class="min-w-0 flex-1 break-words py-2 text-right text-sm" @click="$emit('select', node)"><span aria-hidden="true">{{ node.kind === 'folder' ? '📁' : '▤' }}</span> {{ node.name }}</button>
      </div>
      <p v-if="node.loading" class="p-2 text-xs text-slate-400">در حال بارگذاری…</p>
      <ArchiveBranch v-if="node.kind === 'folder' && (searching || expanded[node.path])" class="mr-3 border-r border-white/10 pr-2" :nodes="node.children" :selected="selected" :searching="searching" @select="$emit('select', $event)" @expand="$emit('expand', $event)" />
    </li>
  </ul>
</template>
