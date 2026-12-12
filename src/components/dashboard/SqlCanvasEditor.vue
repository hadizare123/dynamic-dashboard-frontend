
<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({ modelValue: { type: String, default: '' }, readonly: Boolean })
const emit = defineEmits(['update:modelValue'])
const input = ref(null), highlight = ref(null)
const keywords = new Set('SELECT DISTINCT ALL FROM AS WHERE AND OR NOT JOIN INNER LEFT RIGHT FULL OUTER CROSS ON USING GROUP BY HAVING ORDER ASC DESC NULLS FIRST LAST LIMIT OFFSET FETCH NEXT ROW ROWS ONLY TOP WITH RECURSIVE UNION INTERSECT EXCEPT MINUS CASE WHEN THEN ELSE END IN IS NULL TRUE FALSE EXISTS BETWEEN LIKE ILIKE ESCAPE OVER PARTITION WINDOW FILTER RANGE CURRENT UNBOUNDED PRECEDING FOLLOWING'.split(' '))
const functions = new Set('COUNT SUM AVG MIN MAX COALESCE NULLIF CAST ROUND ROW_NUMBER RANK DENSE_RANK'.split(' '))
const tokenPattern = /(--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|('(?:''|[^'])*(?:'|$))|("(?:""|[^"])*(?:"|$)|`(?:``|[^`])*(?:`|$)|\[(?:\]\]|[^\]])*(?:\]|$))|([\p{L}_][\p{L}\p{N}_$#]*)|(\p{N}+(?:\.\p{N}+)?)/gu
const tokens = computed(() => {
  const parts = []
  let end = 0
  for (const match of props.modelValue.matchAll(tokenPattern)) {
    if (match.index > end) parts.push({ text: props.modelValue.slice(end, match.index) })
    const [text, comment, string, identifier, word, number] = match
    const upper = word?.toUpperCase()
    parts.push({ text, kind: comment ? 'comment' : string ? 'string' : identifier ? 'identifier' : number ? 'number' : keywords.has(upper) ? 'keyword' : functions.has(upper) ? 'function' : undefined })
    end = match.index + text.length
  }
  parts.push({ text: props.modelValue.slice(end) + '\n' })
  return parts
})
function syncScroll() {
  if (input.value && highlight.value) highlight.value.style.transform = `translate(${-input.value.scrollLeft}px, ${-input.value.scrollTop}px)`
}
watch(() => props.modelValue, syncScroll, { flush: 'post' })
</script>

<template>
  <div class="sql-editor" dir="ltr">
    <pre class="sql-colors" aria-hidden="true"><span ref="highlight" class="sql-highlight"><span v-for="(part, index) in tokens" :key="index" :class="part.kind">{{ part.text }}</span></span></pre>
    <textarea ref="input" :value="modelValue" :readonly="readonly" dir="ltr" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="متن SQL" placeholder="جدولی به بوم اضافه کنید یا SQL را بنویسید." @input="emit('update:modelValue', $event.target.value)" @scroll.passive="syncScroll"></textarea>
  </div>
</template>

<style scoped>
.sql-editor { position: relative; flex: 1 0 7rem; min-height: 7rem; margin-top: .4rem; border: 1px solid #514564; border-radius: 8px; background: #0f1422; color: #e2e8f0; }
.sql-editor:focus-within { outline: 2px solid #a9f0d8; }
.sql-colors, textarea { position: absolute; inset: 0; width: 100%; height: 100%; box-sizing: border-box; margin: 0; padding: .65rem; border: 0; font: 400 .875rem/1.5 ui-monospace, Consolas, monospace; text-align: left; letter-spacing: normal; white-space: pre; tab-size: 4; }
.sql-colors { overflow: hidden; pointer-events: none; border-radius: inherit; }
.sql-highlight { display: block; }
textarea { overflow: auto; resize: none; outline: none; color: transparent; caret-color: #e2e8f0; background: transparent; }
textarea::placeholder { color: #b4bfd2; }
textarea::selection { color: #fff; background: #375d89; }
.keyword { color: #8dc9ff; }
.function { color: #e7b9ff; }
.string { color: #a9e9bd; }
.identifier { color: #e4dfed; }
.number { color: #ffd091; }
.comment { color: #a8b5c7; }
@media (forced-colors: active) {
  .sql-colors { display: none; }
  textarea { color: CanvasText; caret-color: CanvasText; background: Canvas; }
}
</style>
