<script setup lang="ts">
/** The start of a column's menu row. */
import BoardMark from './board-mark.vue'
import type { BoardMoveItem } from './board-move-menu'

defineProps<{ item: BoardMoveItem }>()
</script>

<template>
  <span class="flex size-4 shrink-0 items-center justify-center">
    <BoardMark :column="item.column" icon-class="size-3.5" />
  </span>
</template>
