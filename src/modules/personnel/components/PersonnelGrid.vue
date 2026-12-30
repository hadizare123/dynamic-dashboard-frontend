<script setup>
import DataGrid from '../../../shared/ui/DataGrid.vue'

defineOptions({ inheritAttrs: false })
</script>

<template>
  <DataGrid v-bind="$attrs" />
</template>
