<script setup>
import PdfPreviewPane from './PdfPreviewPane.vue'

defineProps({
  src: { type: String, required: true },
  title: { type: String, default: 'سند' },
  withCredentials: Boolean,
})
</script>

<template>
  <PdfPreviewPane :key="`${withCredentials}:${src}`" :src="src" :title="title" :with-credentials="withCredentials" />
</template>
