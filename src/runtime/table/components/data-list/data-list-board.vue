<script setup lang="ts">
import { computed } from 'vue'

import { useDataListUi } from '../../composables/use-data-list-ui'
import type { DataListBoardUi, DataListControlSize } from '../../types'
import BoardRenderer from '../board/board-renderer.vue'

const props = defineProps<{
  height?: string
  size?: DataListControlSize
  fill?: boolean
  ui?: DataListBoardUi
}>()
const dataListUi = useDataListUi()
const resolvedSize = computed(
  () => props.size ?? dataListUi.ui.value.board?.size ?? dataListUi.controlSize.value,
)
const resolvedUi = computed<DataListBoardUi>(() => ({
  ...dataListUi.ui.value.board?.ui,
  ...props.ui,
}))
</script>

<template>
  <BoardRenderer :height="height" :size="resolvedSize" :fill="fill" :ui="resolvedUi">
    <template v-for="(_, name) in $slots" #[name]="scope">
      <slot :name="name" v-bind="scope ?? {}" />
    </template>
  </BoardRenderer>
</template>
