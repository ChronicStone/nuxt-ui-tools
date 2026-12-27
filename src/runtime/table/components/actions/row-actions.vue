<script setup lang="ts">
import UDrawer from '@nuxt/ui/components/Drawer.vue'
import UDropdownMenu from '@nuxt/ui/components/DropdownMenu.vue'
import type { DropdownMenuItem, DropdownMenuProps } from '@nuxt/ui/components/DropdownMenu.vue'
import { computed, ref, shallowRef, useAttrs, watch } from 'vue'

import { useDataListBreakpoint } from '../../composables/use-data-list-breakpoint'
import { useTableInternals } from '../../composables/use-table-internals'
import { useTableRowActionScope } from '../../composables/use-table-row-actions'
import { useTableRowLabels } from '../../composables/use-table-row-labels'
import type { DataListControlSize } from '../../types'
import { createRowActionDropdownGroups, resolveVisibleTableRowActions } from '../../utils'
import BoardMoveMark from '../board/board-move-mark.vue'
import { useBoardMoveMenu } from '../board/board-move-menu'
import BoardMoveState from '../board/board-move-state.vue'
import { useOptionalBoardMoving } from '../board/board-moving'
import ActionSheetList from './action-sheet-list.vue'

defineOptions({
  inheritAttrs: false,
})

const props = defineProps<{
  content?: DropdownMenuProps['content']
  modal?: DropdownMenuProps['modal']
  portal?: DropdownMenuProps['portal']
  arrow?: DropdownMenuProps['arrow']
  disabled?: DropdownMenuProps['disabled']
  size?: DataListControlSize
  ui?: DropdownMenuProps['ui']
}>()

const attrs = useAttrs()
const internals = useTableInternals()
const { isMobile } = useDataListBreakpoint()
const sheetOpen = ref<boolean>(false)
const scope = useTableRowActionScope()
const labels = useTableRowLabels()
/** Names the menu for the record it acts on: the drawer's title and the trigger's accessible name. */
const label = computed(() =>
  scope ? labels.rowActions({ index: scope.value.index, row: scope.value.row }) : undefined,
)
const portal = computed(() => props.portal ?? true)
const visibleActions = computed(() => {
  if (!scope?.value) {
    return []
  }

  return resolveVisibleTableRowActions({
    schema: internals.schema.value,
    scope: scope.value,
  })
})

/** On a board, the card's other columns come first: what a drag does, without dragging. */
const moving = useOptionalBoardMoving()
const move = useBoardMoveMenu({
  onMoved: ([rowId]) => rowId && moving?.focusCard(rowId),
  rowIds: () => (moving && scope ? [moving.board.rowId(scope.value.row)] : []),
})

const items = computed<DropdownMenuItem[][]>(() => {
  if (!scope?.value) return []

  const groups = createRowActionDropdownGroups({
    actions: visibleActions.value,
    scope: scope.value,
  })
  if (!move.available.value) return groups
  return [
    [
      {
        children: move.items.value,
        icon: 'i-lucide-arrow-right-left',
        label: move.label.value,
      },
    ],
    ...groups,
  ]
})

/** The item whose children the sheet shows, instead of the submenu a pointer would open. */
const opened = shallowRef<DropdownMenuItem | null>(null)
const sheetGroups = computed<DropdownMenuItem[][]>(() => {
  const children = opened.value?.children
  if (!children) return items.value
  const groups: DropdownMenuItem[][] = []
  for (const entry of children) {
    if (Array.isArray(entry)) groups.push(entry)
    else (groups[0] ??= []).push(entry)
  }
  return groups
})
watch(sheetOpen, (open) => {
  if (open) opened.value = null
})
function runSheetItem(item: DropdownMenuItem) {
  if (item.children?.length) {
    opened.value = item
    return
  }
  sheetOpen.value = false
  item.onSelect?.(new Event('select'))
}
</script>

<template>
  <UDrawer
    v-if="scope && items.length && isMobile"
    v-model:open="sheetOpen"
    direction="bottom"
    :title="label"
    :ui="{
      header: 'sr-only',
      content: 'nut-dl-sheet rounded-t-[16px]',
      container: 'gap-0 p-0',
      body: 'p-0 pb-4',
    }"
  >
    <slot :items="items" :open="sheetOpen" :label="label" />
    <template #body>
      <ActionSheetList
        :groups="sheetGroups"
        :title="opened?.label"
        @select="runSheetItem"
        @back="opened = null"
      />
    </template>
  </UDrawer>
  <UDropdownMenu
    v-else-if="scope && items.length"
    :items="items"
    :content="props.content"
    :modal="props.modal"
    :portal="portal"
    :arrow="props.arrow"
    :disabled="props.disabled"
    :size="props.size"
    :ui="props.ui"
    v-bind="attrs"
  >
    <template #default="slotProps">
      <slot v-bind="slotProps" :items="items" :label="label" />
    </template>
    <template #board-column-leading="{ item }">
      <BoardMoveMark :item="item" />
    </template>
    <template #board-column-trailing="{ item }">
      <BoardMoveState :item="item" />
    </template>
  </UDropdownMenu>
</template>
