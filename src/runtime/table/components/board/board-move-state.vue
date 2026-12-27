<script setup lang="ts">
/** The end of a column's menu row: a tick where the cards are, or why they may not go there. */
import UIcon from '@nuxt/ui/components/Icon.vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import type { BoardMoveItem } from './board-move-menu'

defineProps<{ item: BoardMoveItem }>()
const { t } = useUiToolsLocale()
</script>

<template>
  <UIcon
    v-if="item.current"
    name="i-lucide-check"
    class="size-3.5 shrink-0"
    role="img"
    :aria-label="t('table.board.currentColumn')"
  />
  <span v-else-if="item.reason" class="max-w-40 truncate text-[12px] font-normal text-muted">
    {{ item.reason }}
  </span>
</template>
