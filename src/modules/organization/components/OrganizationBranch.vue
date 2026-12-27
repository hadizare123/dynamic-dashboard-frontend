<script setup>
import { computed, inject } from 'vue'
import { appointmentStatus } from '../appointmentDates'
import OrgPortrait from './OrgPortrait.vue'
const props = defineProps({
  item: { type: Object, required: true },
  onPath: Boolean,
  searchTarget: Boolean,
})
const { toggle, show, addNode, canCreate, today, appointments } = inject('organizationCards')
const isUnit = computed(() => props.item.node.kind === 'unit')
const holders = computed(() => (appointments[props.item.node.id] ?? [])
  .filter(appointment => appointmentStatus(appointment, today.value) === 'current'))
const person = computed(() => holders.value.find(appointment => appointment.kind === 'اصلی') ?? holders.value[0])
const extraCount = computed(() => Math.max(0, holders.value.length - 1))
const expandable = computed(() => props.item.node.hasChildren ?? !!props.item.node.children?.length)
function profile(event) {
  show(props.item.node, event.currentTarget)
}
</script>
<template>
  <li class="org-node" :class="{ 'unit-node': isUnit, expanded: item.open, 'search-path': onPath, 'search-target': searchTarget }"
      :aria-current="searchTarget ? 'true' : undefined" :data-node="item.node.id" :data-kind="isUnit ? 'unit' : 'post'"
      :style="{ left: `${item.x}px`, top: `${item.y}px` }">
    <button v-if="isUnit" type="button" class="body unit-body" aria-haspopup="dialog"
      :aria-label="`واحد سازمانی ${item.node.title}؛ نمایش مشخصات`" @click="profile">
      <svg class="unit-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
        <path d="M3 9h18v11H3zM7 9V5l5-2 5 2v4M8 13h2m4 0h2m-8 3h2m4 0h2" />
      </svg>
      <span class="unit-caption"><small>واحد سازمانی<span v-if="item.node.code"> · کد: <bdi>{{ item.node.code }}</bdi></span></small><strong :title="item.node.title">{{ item.node.title }}</strong></span>
    </button>
    <button v-if="!isUnit && person" type="button" class="face" aria-haspopup="dialog" :aria-label="`انتصاب‌های ${item.node.title}`" @click="profile">
      <OrgPortrait :person="person" class="mini" />
    </button>
    <button v-if="!isUnit" type="button" class="body" aria-haspopup="dialog"
      :aria-label="`${item.node.title}${item.node.unitName ? `؛ واحد ${item.node.unitName}` : ''}؛ ${holders.length.toLocaleString('fa-IR')} متصدی فعلی؛ نمایش مشخصات و سوابق`" @click="profile">
      <span class="holder-line">
        <strong>{{ person?.name || 'بدون متصدی فعلی' }}</strong>
        <span v-if="extraCount" class="holders-badge" dir="ltr" aria-hidden="true">+{{ extraCount.toLocaleString('fa-IR') }}</span>
      </span>
      <small :title="item.node.title">{{ item.node.title }}</small>
      <small v-if="item.node.code">کد: <bdi>{{ item.node.code }}</bdi></small>
    </button>
    <button v-if="expandable" class="switch" type="button" :aria-expanded="item.open"
      :aria-label="`${item.open ? 'جمع کردن' : 'باز کردن'} ${item.node.title}`"
      @click="toggle(item)">{{ item.open ? '▴' : '▾' }}</button>
    <button v-if="canCreate" class="add-node" :class="item.side < 0 ? 'add-node-left' : 'add-node-right'" type="button" :aria-label="`درج زیرمجموعه برای ${item.node.title}`"
      title="درج زیرمجموعه" @click="addNode(item, $event.currentTarget)">+</button>
  </li>
</template>
<style scoped>
.org-node { position:absolute; box-sizing:border-box; width:246px; height:82px; padding:0; margin:0; list-style:none; border:2px solid transparent; border-radius:15px; background:#fafcff; box-shadow:0 5px 14px #0003; }
.org-node:hover,.expanded { border-color:#5adccb; background:#effffb; }
.org-node.search-path { border-color:#6abaff; background:#eff7ff; }
.org-node.search-target { z-index:1; border-color:#58b9ff; background:#e5f3ff; box-shadow:0 0 0 3px #5bbcffcc,0 0 24px 5px #2d9cffaa; }
.org-node button { box-sizing:border-box; font-family:inherit; cursor:pointer; border:0; background:none; padding:0; color:#162c45; }
.org-node .body { width:100%; height:100%; padding:0 14px 0 69px; direction:rtl; text-align:right; border-radius:13px; }
.holder-line { display:flex; align-items:center; gap:6px; }
.holders-badge { flex:none; padding:1px 6px; border-radius:999px; background:#164f82; color:#fff; font-size:11px; font-weight:750; }
.body strong,.body small { display:block; line-height:1.85; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.body strong { font-size:15px; font-weight:750; }
.body small { font-size:12px; color:#506780; }
.expanded small { color:#0c786e; }
.org-node .face { position:absolute; left:13px; top:13px; border-radius:50%; }
.mini { width:52px; height:52px; }
.org-node .switch { position:absolute; bottom:-16px; left:calc(50% - 14px); width:28px; height:28px; border:2px solid #153048; border-radius:50%; background:#dffaf2; color:#006e59; font-size:20px; line-height:22px; }
.org-node .add-node { position:absolute; top:calc(50% - 14px); width:28px; height:28px; border:2px solid #153048; border-radius:50%; background:#dffaf2; color:#006e59; font-size:20px; line-height:22px; }
.org-node .add-node-left { left:-15px; }
.org-node .add-node-right { right:-15px; }
.org-node .add-node:hover { color:white; background:#147c73; }
.expanded .switch,.switch:hover { color:white; background:#147c73; }
.unit-node { border:2px dashed #d5a64e; border-radius:7px; background:#fff5d9; }
.unit-node:hover,.unit-node.expanded { border-color:#be8121; background:#ffedbd; }
.unit-node.search-path,.unit-node.search-target { border-color:#58b9ff; background:#fff5d9; }
.unit-node .unit-body { display:flex; align-items:center; gap:10px; padding:0 12px; border-radius:5px; color:#593d14; }
.unit-icon { box-sizing:border-box; flex:none; width:39px; height:39px; padding:7px; background:#f6dfaa; border-radius:7px; color:#70480d; }
.unit-caption { min-width:0; }
.unit-node .unit-caption small { color:#79541b; }
.unit-node .switch { background:#fff0c9; color:#744809; }
.unit-node.expanded .switch,.unit-node .switch:hover { background:#8b5d16; color:white; }
.org-node button:focus-visible,.face:hover { outline:3px solid #37cbb7; outline-offset:2px; }
@media (prefers-reduced-motion:no-preference) { .org-node { transition:left .38s ease,top .38s ease; animation:org-in .28s ease; } }
@keyframes org-in { from { opacity:0; } }
</style>
