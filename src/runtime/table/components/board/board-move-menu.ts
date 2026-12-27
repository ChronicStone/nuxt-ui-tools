import type { DropdownMenuItem } from '@nuxt/ui/components/DropdownMenu.vue'
import { computed } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import { resolveTextValue } from '../../../shared/utils/render'
import { useTableInternals } from '../../composables/use-table-internals'
import type { TableBoardColumnState } from '../../types'

/** Slot a column's menu row is drawn through: its dot before, its state after. */
const BOARD_COLUMN_SLOT = 'board-column'

export type BoardMoveItem = DropdownMenuItem & {
  column: TableBoardColumnState
  /** Every card is already there. */
  current: boolean
  /** Why the cards may not go there. */
  reason?: string
}

export function isBoardMoveItem(item: DropdownMenuItem): item is BoardMoveItem {
  return item.slot === BOARD_COLUMN_SLOT
}

/**
 * « Move to »: the same move as a drag, for a menu. Lists every column, folded ones included,
 * ticks the one the cards are in and says why a column refuses them.
 */
export function useBoardMoveMenu(options: {
  rowIds: () => string[]
  onMoved?: (rowIds: string[]) => void
}) {
  const { board } = useTableInternals().queryContent
  const { t } = useUiToolsLocale()

  const rows = computed(() =>
    board.active.value && board.isMovable.value ? board.rowsOf(options.rowIds()) : [],
  )
  const available = computed(() => rows.value.some((row) => board.canPickUp(row)))

  const items = computed<BoardMoveItem[]>(() =>
    available.value ? board.columns.value.map(toItem) : [],
  )

  function toItem(column: TableBoardColumnState): BoardMoveItem {
    const current = rows.value.every((row) => board.columnOf(board.rowId(row))?.key === column.key)
    const refusal = current ? null : board.refusal(rows.value, column.key)
    return {
      column,
      current,
      disabled: current || refusal !== null,
      icon: column.icon,
      label: resolveTextValue(column.label),
      onSelect: () => {
        const rowIds = rows.value.map(board.rowId)
        if (board.move({ rowIds, to: column.key })) options.onMoved?.(rowIds)
      },
      reason: refusal === null ? undefined : refusal || t('table.board.refused'),
      slot: BOARD_COLUMN_SLOT,
    }
  }

  const label = computed(() => t('table.board.moveTo'))

  return { available, items, label }
}
