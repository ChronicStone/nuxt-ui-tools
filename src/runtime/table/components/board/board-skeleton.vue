<script setup lang="ts">
import { computed } from 'vue'

import { useTableInternals } from '../../composables/use-table-internals'
import BoardContent from './board-content'

const internals = useTableInternals()
const renderSkeleton = computed(() => internals.schema.value.board?.renderSkeleton)
</script>

<template>
  <BoardContent v-if="renderSkeleton" :render="renderSkeleton" />
  <div
    v-else
    class="nut-dl-board__skeleton flex min-h-[82px] gap-2.5 rounded-[10px] border border-default bg-default px-3 pt-[11px]"
  >
    <span
      class="size-7 shrink-0 animate-pulse rounded-[7px] bg-accented motion-reduce:animate-none"
    />
    <span class="grid flex-1 content-start gap-2 pt-1">
      <span class="h-2.5 w-3/4 animate-pulse rounded bg-accented motion-reduce:animate-none" />
      <span class="h-2 w-1/2 animate-pulse rounded bg-accented motion-reduce:animate-none" />
    </span>
  </div>
</template>
