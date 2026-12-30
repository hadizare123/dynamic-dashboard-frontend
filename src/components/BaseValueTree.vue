<script setup>
import UiButton from '../shared/ui/UiButton.vue'

defineProps({
  nodes: { type: Array, required: true },
  busy: Boolean,
})
const emit = defineEmits(['edit', 'delete', 'add-child', 'toggle'])
</script>

<template>
  <ul class="space-y-2">
    <li v-for="node in nodes" :key="node.oc_base_valuey_id">
      <div class="flex flex-wrap items-center gap-2 rounded-lg border border-slate-500/50 p-2 text-[13px]" :style="{ marginInlineStart: `min(${node.depth * 1.5}rem, 15%)` }">
        <UiButton v-if="node.children.length" variant="ghost" :aria-expanded="node.expanded" :aria-label="`${node.expanded ? 'بستن' : 'باز کردن'} زیرمجموعه‌های ${node.name}`" @click="emit('toggle', node.oc_base_valuey_id)">
          <span aria-hidden="true">{{ node.expanded ? '▾' : '◂' }}</span>
        </UiButton>
        <span v-else class="inline-block w-8 text-center opacity-60" aria-hidden="true">•</span>
        <span class="w-20 shrink-0 text-center text-xs opacity-75" :title="`OC_BASE_VALUE_LINK: ${node.oc_base_value_link ?? 0}`">{{ node.oc_base_value_link ?? 0 }}</span>
        <span class="w-16 shrink-0 text-center text-xs opacity-75" :title="`sequence: ${node.sequence ?? 0}`">{{ node.sequence ?? 0 }}</span>
        <span class="min-w-0 flex-1 break-words font-semibold">{{ node.name }}</span>
        <UiButton variant="secondary" :disabled="busy" :aria-label="`افزودن زیرمجموعه به ${node.name}`" @click="emit('add-child', node)">افزودن زیرمجموعه</UiButton>
        <UiButton variant="secondary" :disabled="busy" :aria-label="`ویرایش ${node.name}`" @click="emit('edit', node)">ویرایش</UiButton>
        <UiButton variant="danger" :disabled="busy" :aria-label="`حذف ${node.name}`" @click="emit('delete', node)">حذف</UiButton>
      </div>
    </li>
  </ul>
</template>
