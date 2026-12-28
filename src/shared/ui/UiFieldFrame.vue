<script setup>
defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  hint: String,
  error: String,
  required: Boolean,
  inline: Boolean,
})
</script>

<template>
  <div class="ds-field" :class="{ 'ds-field--inline': inline }">
    <div class="ds-field__main">
      <slot v-if="inline" />
      <label :for="id" class="ds-field__label">
        {{ label }}<span v-if="required" class="ds-field__required" aria-hidden="true"> *</span>
      </label>
      <slot v-if="!inline" />
    </div>
    <div v-if="hint" :id="`${id}-hint`" class="ds-field__hint">{{ hint }}</div>
    <div v-if="error" :id="`${id}-error`" class="ds-field__error">{{ error }}</div>
  </div>
</template>

<style scoped>
.ds-field, .ds-field__main { display: grid; min-inline-size: 0; gap: .4rem; }
.ds-field { color: var(--ui-text); overflow-wrap: anywhere; }
.ds-field--inline .ds-field__main { display: flex; align-items: center; gap: .65rem; min-block-size: var(--ui-field-height); }
.ds-field__label { font-weight: 600; }
.ds-field--inline label { cursor: pointer; }
.ds-field__hint, .ds-field__error { font-size: .875rem; }
.ds-field__hint { color: var(--ui-muted); }
.ds-field__required, .ds-field__error { color: var(--ui-danger); }
.ds-field__main :slotted(.ds-control) { font: inherit; color-scheme: var(--ui-scheme); margin: 0; }
.ds-field__main :slotted(.ds-control--block) {
  box-sizing: border-box; display: block; width: 100%; min-width: 0;
  min-height: var(--ui-field-height); padding: var(--ui-field-padding);
  background-color: var(--ui-surface); border: 1px solid var(--ui-line);
  border-radius: var(--ui-field-radius); color: var(--ui-text);
}
.ds-field__main :slotted(.ds-control::placeholder) { color: var(--ui-muted); }
.ds-field__main :slotted(.ds-control:focus-visible) { outline: var(--ui-focus-width) solid var(--ui-focus); outline-offset: 2px; }
.ds-field__main :slotted(.ds-control[aria-invalid='true']) { border-color: var(--ui-danger); }
.ds-field__main :slotted(.ds-control:read-only:not(select):not([type='checkbox'])),
.ds-field__main :slotted(.ds-control:disabled) { opacity: .75; }
.ds-field__main :slotted(.ds-control:disabled) { cursor: not-allowed; }
.ds-field__main :slotted(.ds-check) {
  appearance: auto; flex: none; inline-size: 1.2rem; block-size: 1.2rem;
  accent-color: var(--ui-primary); cursor: pointer;
}
</style>
