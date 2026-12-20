<script setup>
import { computed, ref, watch } from 'vue'
const props = defineProps({ person: { type: Object, required: true } })
const failed = ref(false)
watch(() => props.person.photo, () => { failed.value = false })
const colors = computed(() => [
  ['#d6e7fa','#273e62','#352b2b','#edb692'], ['#f6e0e7','#804564','#553449','#edb899'],
  ['#e7e4fd','#554890','#332f53','#daa07a'], ['#d5eee8','#25625a','#322b2a','#cb906a']
][props.person.palette] || ['#e4edf5','#566981','#445164','#e5b698'])
const scarf = computed(() => [1,2].includes(props.person.palette))
</script>
<template>
  <img v-if="person.photo && !failed" class="portrait" :src="person.photo" alt="" @error="failed = true">
  <svg v-else class="portrait" viewBox="0 0 80 80" aria-hidden="true">
    <rect width="80" height="80" :fill="colors[0]"/>
    <path d="M5 84Q6 56 40 56T75 84" :fill="colors[1]"/>
    <path v-if="!scarf" d="M28 57L40 80 52 57" fill="white"/>
    <path d="M33 47v11l7 7 7-7V47" :fill="colors[3]"/>
    <path v-if="scarf" d="M13 66Q18 56 18 32C18 0 62 0 62 32Q62 56 67 66L38 77Z" :fill="colors[2]"/>
    <path d="M23 32Q23 13 40 13T57 32V39C56 61 25 61 23 39Z" :fill="colors[3]"/>
    <path :d="scarf ? 'M22 35Q36 30 43 20Q47 30 58 34C62 1 16 1 22 35' : 'M22 39L20 23Q20 14 29 13Q43 3 59 15L56 19Q63 23 57 38L52 24Q43 29 27 25Z'" :fill="colors[2]"/>
    <path d="M29 33q3-2 7-1m8 0q4-1 7 1M33 37v1m14-1v1" fill="none" stroke="#372a2d" stroke-width="2" stroke-linecap="round"/>
    <path d="M36 46q4 3 8 0" fill="none" stroke="#9e5046" stroke-width="1.6" stroke-linecap="round"/>
  </svg>
</template>
<style scoped>
.portrait { display:block; flex:none; aspect-ratio:1; object-fit:cover; border-radius:50%; }
</style>
