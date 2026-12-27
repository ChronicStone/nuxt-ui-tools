import { computed, inject, nextTick, onScopeDispose, provide, ref, shallowRef, watch } from 'vue'
import type { InjectionKey } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import { isNullish } from '../../../shared/utils/predicate'
import { resolveTextValue } from '../../../shared/utils/render'
import { useTableInternals } from '../../composables/use-table-internals'
import { TABLE_BOARD_LANDED_MS, TABLE_BOARD_SETTLE_MS } from '../../constants/board'
import type {
  GenericObject,
  TableGridRenderParams,
  TableRuntimeRecord,
  TableTextValue,
} from '../../types'

/** Where held cards would land: a column, and the card above them (`null` for the top). */
export interface BoardTarget {
  key: string
  after: string | null
}

/** What a card's callbacks receive. */
export type BoardCardParams = TableGridRenderParams<
  GenericObject,
  TableRuntimeRecord,
  TableRuntimeRecord
>

type BoardDrag = typeof import('./board-drag')

/**
 * What the reader is doing with cards: which ones they hold, by pointer or by keyboard, where those
 * would land, and what a screen reader is told about it. The moves themselves belong to
 * `useTableBoard`; this is only their gesture.
 */
function createBoardMoving() {
  const internals = useTableInternals()
  const { board } = internals.queryContent
  const { t } = useUiToolsLocale()

  /** The drag library, once loaded. A board nobody can move never loads it. */
  const drag = shallowRef<BoardDrag | null>(null)
  const heldBy = ref<'pointer' | 'keyboard' | null>(null)
  const target = shallowRef<BoardTarget | null>(null)
  const heldRows = computed(() => board.rowsOf([...board.heldRowIds.value]))

  /* ── telling a screen reader ───────────────────────────────── */
  const announcement = ref<string>('')
  function announce(text: string) {
    announcement.value = ''
    void nextTick(() => (announcement.value = text))
  }

  function renderParams(row: GenericObject): BoardCardParams {
    const rowId = board.rowId(row)
    return {
      context: internals.queryContent.contextData.value,
      index: indexOf(rowId),
      layout: 'board',
      pageContext: internals.queryContent.pageContextData.value,
      row,
      selection: {
        enabled: internals.selection.selectionEnabled.value,
        renderControl: () => null,
        selected: internals.selection.isRowSelected({ rowId }),
        toggle: (options) => internals.selection.toggleRowSelection({ rowId, ...options }),
      },
      tableApi: internals.tableApi,
    }
  }

  function nameOf(row: GenericObject) {
    const label =
      internals.schema.value.rowLabel?.(row) ??
      internals.schema.value.board?.card?.title(renderParams(row))
    return isNullish(label) || label === '' ? board.rowId(row) : String(label)
  }

  function nameAll(rows: readonly GenericObject[]) {
    const [first] = rows
    if (rows.length === 1 && first) return nameOf(first)
    return t('table.board.cards', { count: rows.length })
  }

  function columnLabel(key: string) {
    return labelOf(board.columns.value.find((column) => column.key === key)?.label)
  }

  function indexOf(rowId: string) {
    const rows = board.columnOf(rowId)?.rows ?? []
    return rows.findIndex((row) => board.rowId(row) === rowId)
  }

  /* ── holding ───────────────────────────────────────────────── */
  /** The cards that move with this one: the whole selection when it is part of it. */
  function bundleOf(rowId: string) {
    if (!internals.selection.isRowSelected({ rowId })) return [rowId]
    return board.rowsOf(internals.selection.selectedKeys.value).map(board.rowId)
  }

  function pickUp(rowId: string, by: 'pointer' | 'keyboard') {
    board.hold(bundleOf(rowId))
    heldBy.value = by
    target.value = null
    announce(t('table.board.announce.pickedUp', { label: nameAll(heldRows.value) }))
  }

  /** Why the held cards may not land in a column: `null` when they may, or already are there. */
  function refusalOf(key: string) {
    const rows = heldRows.value
    if (!rows.length || rows.every((row) => board.columnOf(board.rowId(row))?.key === key)) {
      return null
    }
    const reason = board.refusal(rows, key)
    return reason === null ? null : reason || t('table.board.refused')
  }

  /** The column's cards without the ones held, which is what they are placed among. */
  function placesIn(key: string) {
    const column = board.columns.value.find((candidate) => candidate.key === key)
    return (column?.rows ?? []).map(board.rowId).filter((id) => !board.heldRowIds.value.has(id))
  }

  function aim(next: BoardTarget | null) {
    const current = target.value
    if (current?.key === next?.key && current?.after === next?.after) return
    target.value = next
  }

  /** Aims at the edge of a card, or under a column's last card when over none. */
  function aimAt(key: string, over?: { rowId: string; edge: 'top' | 'bottom' }) {
    const places = placesIn(key)
    if (!board.isManualOrder.value) return aim({ after: null, key })
    if (!over) return aim({ after: places.at(-1) ?? null, key })
    if (over.edge === 'bottom') return aim({ after: over.rowId, key })
    aim({ after: places[places.indexOf(over.rowId) - 1] ?? null, key })
  }

  function letGo() {
    heldBy.value = null
    target.value = null
  }

  function cancel() {
    if (!heldBy.value) return
    letGo()
    board.release()
    announce(t('table.board.announce.cancelled'))
  }

  /** Drops the held cards where they are aimed. Returns whether anything moved. */
  function drop() {
    const aimed = target.value
    if (!aimed) {
      cancel()
      return false
    }
    const refused = refusalOf(aimed.key)
    letGo()
    const moved = board.release({ after: aimed.after, to: aimed.key })
    if (!moved && refused) announceRefusal(aimed.key, refused)
    return moved
  }

  function announceRefusal(key: string, reason: string) {
    announce(t('table.board.announce.overRefused', { column: columnLabel(key), reason }))
  }

  /* ── after a move ──────────────────────────────────────────── */
  const landed = shallowRef<ReadonlySet<string>>(new Set())
  const settling = ref<boolean>(false)
  let landedTimer: ReturnType<typeof setTimeout> | undefined
  let settleTimer: ReturnType<typeof setTimeout> | undefined

  function settle() {
    settling.value = true
    clearTimeout(settleTimer)
    settleTimer = setTimeout(() => (settling.value = false), TABLE_BOARD_SETTLE_MS)
  }

  watch(board.moved, (moved) => {
    if (!moved) return
    const ids = moved.rowIds
    if (ids.every((rowId) => internals.selection.isRowSelected({ rowId }))) {
      internals.selection.clearSelection()
    }
    settle()
    landed.value = new Set(ids)
    clearTimeout(landedTimer)
    landedTimer = setTimeout(() => (landed.value = new Set()), TABLE_BOARD_LANDED_MS)
    announce(
      t('table.board.announce.moved', {
        column: columnLabel(moved.to),
        label: nameAll(board.rowsOf(ids)),
      }),
    )
  })

  watch(board.failures, (failures, previous) => {
    const back = [...failures.keys()].filter((id) => !previous.has(id))
    if (!back.length) return
    settle()
    announce(t('table.board.announce.returned', { label: nameAll(board.rowsOf(back)) }))
  })

  onScopeDispose(() => {
    clearTimeout(landedTimer)
    clearTimeout(settleTimer)
    if (heldBy.value) board.release()
  })

  /* ── one card per column in the tab order ──────────────────── */
  const currentRowId = ref<string | null>(null)
  /** The card to focus once its column has it on screen. */
  const focusRequest = shallowRef<{ rowId: string } | null>(null)
  function focusCard(rowId: string) {
    currentRowId.value = rowId
    focusRequest.value = { rowId }
  }

  return {
    aim,
    aimAt,
    announce,
    announceRefusal,
    announcement,
    board,
    bundleOf,
    cancel,
    columnLabel,
    currentRowId,
    drag,
    drop,
    focusCard,
    focusRequest,
    heldBy,
    heldRows,
    indexOf,
    landed,
    nameOf,
    pickUp,
    placesIn,
    refusalOf,
    renderParams,
    retry: board.retry,
    settling,
    target,
  }
}

export type BoardMoving = ReturnType<typeof createBoardMoving>

// SAFETY: the symbol is module-private and its only provider shares this exact contract.
const BOARD_MOVING_KEY = Symbol('nuxt-ui-tools.table.board-moving') as InjectionKey<BoardMoving>

export function provideBoardMoving() {
  const moving = createBoardMoving()
  provide(BOARD_MOVING_KEY, moving)
  return moving
}

export function useBoardMoving() {
  const moving = inject(BOARD_MOVING_KEY, null)
  if (!moving) throw new Error('useBoardMoving must be called inside a <DataListBoard>')
  return moving
}

/** The board around this component, or `null` for a card's menu used in another layout. */
export function useOptionalBoardMoving() {
  return inject(BOARD_MOVING_KEY, null)
}

export function labelOf(label: TableTextValue | undefined) {
  return resolveTextValue(label)
}
