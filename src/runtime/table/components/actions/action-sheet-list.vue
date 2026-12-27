<script setup lang="ts">
/** A menu's items as the rows of a bottom sheet: one level at a time, with a way back. */
import type { DropdownMenuItem } from '@nuxt/ui/components/DropdownMenu.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import BoardMoveMark from '../board/board-move-mark.vue'
import { isBoardMoveItem } from '../board/board-move-menu'
import BoardMoveState from '../board/board-move-state.vue'

defineProps<{
  groups: DropdownMenuItem[][]
  /** The item this level was opened from. */
  title?: string
}>()
const emit = defineEmits<{ select: [item: DropdownMenuItem]; back: [] }>()
const { t } = useUiToolsLocale()
</script>

<template>
  <div class="px-[10px] pt-2">
    <button
      v-if="title"
      type="button"
      class="nut-dl-sheet__row nut-dl-sheet__back flex h-[46px] w-full items-center gap-[10px] rounded-lg px-[10px] text-left text-[15px] font-semibold text-highlighted active:bg-elevated"
      :aria-label="`${t('table.filters.sheet.back')} · ${title}`"
      @click="emit('back')"
    >
      <UIcon name="i-lucide-chevron-left" class="size-4 shrink-0 text-muted" />
      <span class="min-w-0 flex-1 truncate">{{ title }}</span>
    </button>
    <template v-for="(group, groupIndex) in groups" :key="groupIndex">
      <div v-if="groupIndex" class="my-1 border-t border-default" />
      <button
        v-for="(item, index) in group"
        :key="index"
        type="button"
        class="nut-dl-sheet__row flex h-[46px] w-full items-center gap-[10px] rounded-lg px-[10px] text-left text-[15px] text-highlighted active:bg-elevated disabled:text-dimmed"
        :class="item.color === 'error' ? 'text-error' : ''"
        :disabled="Boolean(item.disabled)"
        :aria-haspopup="item.children?.length ? 'menu' : undefined"
        @click="emit('select', item)"
      >
        <BoardMoveMark v-if="isBoardMoveItem(item)" :item="item" />
        <UIcon
          v-else-if="item.icon"
          :name="item.icon"
          class="size-4 shrink-0 text-muted"
          :class="item.color === 'error' ? 'text-error' : ''"
        />
        <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
        <BoardMoveState v-if="isBoardMoveItem(item)" :item="item" />
        <UIcon
          v-if="item.children?.length"
          name="i-lucide-chevron-right"
          class="size-4 shrink-0 text-dimmed"
        />
      </button>
    </template>
  </div>
</template>
