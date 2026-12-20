<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const props = defineProps({ item: { type: Object, required: true }, collapsed: Boolean })
const emit = defineEmits(['navigate'])
const route = useRoute()
const linkClass = 'flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-white/5 focus-visible:outline focus-visible:outline-blue-300'
const activeClass = 'bg-blue-500/15 text-blue-300'
const groupOpen = ref(false)
function containsActiveForm(item) {
  return item.kind === 'form' ? item.to.name === route.name : item.children.some(containsActiveForm)
}
const groupActive = computed(() => {
  if (props.item.kind !== 'group') return false
  const group = props.item.to.query.group
  const selected = route.query.group
  return containsActiveForm(props.item) || (route.name === 'archive-home' && typeof selected === 'string' && (selected === group || selected.startsWith(`${group}/`)))
})
watch([() => route.fullPath, groupActive], () => { if (groupActive.value) groupOpen.value = true }, { immediate: true })
</script>

<template>
  <div v-if="item.kind === 'group' && !collapsed">
    <button type="button" :class="[linkClass, 'w-full text-start', { [activeClass]: groupActive }]" :aria-expanded="groupOpen" @click="groupOpen = !groupOpen">
      <span aria-hidden="true">{{ item.icon || '▦' }}</span>
      <span class="flex-1">{{ item.label }}</span>
      <span aria-hidden="true">{{ groupOpen ? '⌃' : '⌄' }}</span>
    </button>
    <div v-if="groupOpen" class="ms-3 grid gap-1 border-s border-white/15 ps-2">
      <ArchiveNavItem v-for="child in item.children" :key="child.key" :item="child" @navigate="emit('navigate')" />
    </div>
  </div>
  <RouterLink v-else :to="item.to" :title="item.label" :aria-label="item.label" :exact-active-class="item.kind === 'group' ? '' : activeClass" :class="[linkClass, { 'justify-center': collapsed, [activeClass]: groupActive }]" @click="emit('navigate')">
    <span aria-hidden="true">{{ item.icon || '▤' }}</span><span v-if="!collapsed">{{ item.label }}</span>
  </RouterLink>
</template>
