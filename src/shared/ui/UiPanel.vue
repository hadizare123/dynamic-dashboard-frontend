<script setup>
defineProps({ title: String })
</script>

<template>
  <section class="ui-card">
    <header v-if="title || $slots.header || $slots.actions">
      <slot name="header"><h2 v-if="title">{{ title }}</h2></slot>
      <slot name="actions" />
    </header>
    <div class="body"><slot /></div>
    <footer v-if="$slots.footer"><slot name="footer" /></footer>
  </section>
</template>

<style scoped>
.ui-card { min-width: 0; border: 1px solid var(--ui-line); border-radius: var(--ui-panel-radius); background: var(--ui-surface); color: var(--ui-text); overflow-wrap: anywhere; }
header, footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .75rem; padding: 1rem 1.25rem; }
header { border-bottom: 1px solid var(--ui-line); }
h2 { font-weight: 700; font-size: 1.05rem; }
.body { padding: 1.25rem; }
footer { border-top: 1px solid var(--ui-line); color: var(--ui-muted); }
</style>
