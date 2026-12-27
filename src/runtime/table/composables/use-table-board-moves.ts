import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import type { ComputedRef } from 'vue'

import { isFunction, isObject, isString } from '../../shared/utils/predicate'
import type {
  GenericObject,
  TableBoardMoveFailure,
  TableBoardValue,
  TableRuntimeRecord,
  TableSchemaView,
  TableSortingRule,
} from '../types'
import {
  activeTableBoardMoves,
  pruneTableBoardMoves,
  replayTableBoardMoves,
} from '../utils/board/moves'
import type { TableBoardBaseColumn, TableBoardMove } from '../utils/board/moves'

/** How long the board waits before asking again a source that still shows a saved card where it was. */
const SOURCE_LAG_MS = 2000

export interface UseTableBoardMovesParams<TColumn extends TableBoardBaseColumn> {
  schema: ComputedRef<TableSchemaView>
  context: ComputedRef<TableRuntimeRecord>
  /** The columns as the source returned them. */
  columns: ComputedRef<(TColumn & { value: TableBoardValue })[]>
  sorting: ComputedRef<TableSortingRule | null>
  /** Identifies the current filters and search. */
  scope: ComputedRef<string>
  rowId: (row: GenericObject) => string
  /** Asks the source again for these columns; resolves once their answers are on screen. */
  refetch: (keys: string[]) => Promise<void>
}

/**
 * Moves cards before the server answers. A move joins `moves`, which the columns are replayed
 * through, so the card and both counts change at once; `onMove` then runs. Once it resolves the
 * columns involved are asked again and the move is dropped when they agree with it. When it
 * rejects, the move is dropped straight away, which is what puts the card back.
 */
export function useTableBoardMoves<TColumn extends TableBoardBaseColumn>(
  params: UseTableBoardMovesParams<TColumn>,
) {
  type Column = TColumn & { value: TableBoardValue }

  const board = computed(() => params.schema.value.board)
  const moves = shallowRef<TableBoardMove[]>([])
  const failures = shallowRef<ReadonlyMap<string, TableBoardMoveFailure>>(new Map())
  const saves = new Map<number, Promise<void>>()
  /** Columns a refused save may have changed anyway. */
  const doubtful = new Set<string>()
  let sequence = 0

  /** Cards keep the place they are dropped at only while the board is sorted by that place. */
  const isManualOrder = computed(() => {
    const manualOrder = board.value?.manualOrder
    return (
      manualOrder !== undefined &&
      params.sorting.value?.key === manualOrder &&
      params.sorting.value.dir === 'asc'
    )
  })
  const isMovable = computed(() => Boolean(board.value?.onMove))
  /** The last move made, however it was asked for: a drag, the keyboard, a menu or the page. */
  const moved = shallowRef<{ rowIds: string[]; to: string } | null>(null)

  const live = computed<Column[]>(() =>
    replayTableBoardMoves({
      columns: params.columns.value,
      groupBy: board.value?.groupBy ?? '',
      moves: moves.value,
      rowId: params.rowId,
      scope: params.scope.value,
      sorting: isManualOrder.value ? null : params.sorting.value,
    }),
  )

  /* ── while cards are held ──────────────────────────────────── */
  const heldRowIds = shallowRef<ReadonlySet<string>>(new Set())
  const frozen = shallowRef<Column[] | null>(null)
  /**
   * What is on screen. While the reader holds cards the columns keep still under them: a page that
   * lands meanwhile shows once they let go, except for cards that only add to the end.
   */
  const columns = computed<Column[]>(() => {
    const kept = frozen.value
    if (!kept) return live.value
    return kept.map((column) => {
      const next = live.value.find((candidate) => candidate.key === column.key)
      const grown =
        next !== undefined &&
        next.rows.length >= column.rows.length &&
        column.rows.every((row, index) => {
          const other = next.rows[index]
          return other !== undefined && params.rowId(other) === params.rowId(row)
        })
      return grown ? next : column
    })
  })

  function hold(rowIds: string[]) {
    frozen.value = columns.value
    heldRowIds.value = new Set(rowIds)
  }

  /** Lets go of the held cards, over a column to move them there or anywhere else to cancel. */
  function release(target?: { to: string; after: string | null }) {
    const rowIds = [...heldRowIds.value]
    frozen.value = null
    heldRowIds.value = new Set()
    const hasMoved = target ? move({ ...target, rowIds }) : false
    if (!hasMoved) void sync()
    return hasMoved
  }

  /* ── what may move ─────────────────────────────────────────── */
  function columnOf(rowId: string) {
    return columns.value.find((column) => column.rows.some((row) => params.rowId(row) === rowId))
  }

  function rowsOf(rowIds: readonly string[]) {
    const wanted = new Set(rowIds)
    return columns.value.flatMap((column) =>
      column.rows.filter((row) => wanted.has(params.rowId(row))),
    )
  }

  /**
   * Why these cards may not go to a column: the reason `canMove` gave, `''` when it gave none, and
   * `null` when they may. A card already there does not move, so nothing is asked about it.
   */
  function refusal(rows: readonly GenericObject[], key: string): string | null {
    const column = columns.value.find((candidate) => candidate.key === key)
    if (!column || !isMovable.value) return ''
    const canMove = board.value?.canMove
    if (!isFunction(canMove)) return null
    for (const row of rows) {
      if (!isManualOrder.value && columnOf(params.rowId(row))?.key === key) continue
      const answer = canMove({ context: params.context.value, row, to: column.value })
      if (isString(answer)) return answer
      if (!answer) return ''
    }
    return null
  }

  function canPickUp(row: GenericObject) {
    if (!isMovable.value) return false
    const own = columnOf(params.rowId(row))?.key
    return columns.value.some(
      (column) =>
        (isManualOrder.value || column.key !== own) && refusal([row], column.key) === null,
    )
  }

  /** Whether dropping these cards there would leave the board as it is. */
  function isSamePlace(rowIds: readonly string[], key: string, after: string | null) {
    const column = columns.value.find((candidate) => candidate.key === key)
    if (!column) return true
    const ids = column.rows.map(params.rowId)
    const moving = new Set(rowIds)
    if (!rowIds.every((id) => ids.includes(id))) return false
    if (!isManualOrder.value) return true
    const rest = ids.filter((id) => !moving.has(id))
    const at = after === null ? 0 : rest.indexOf(after) + 1
    if (after !== null && at === 0) return true
    rest.splice(at, 0, ...ids.filter((id) => moving.has(id)))
    return rest.every((id, index) => id === ids[index])
  }

  /* ── moving ────────────────────────────────────────────────── */
  function move(options: { rowIds: string[]; to: string; after?: string | null }): boolean {
    const after = isManualOrder.value ? (options.after ?? null) : null
    const rows = rowsOf(options.rowIds).filter(
      (row) => isManualOrder.value || columnOf(params.rowId(row))?.key !== options.to,
    )
    const rowIds = rows.map(params.rowId)
    const target = columns.value.find((column) => column.key === options.to)
    if (!target || !rows.length || isSamePlace(rowIds, options.to, after)) return false
    if (refusal(rows, options.to) !== null) return false

    const anchor = after === null ? null : (rowsOf([after])[0] ?? null)
    sequence += 1
    const entry: TableBoardMove = {
      after,
      askedAt: null,
      confirmed: false,
      final: false,
      from: [...new Set(rowIds.map((id) => columnOf(id)?.key ?? options.to))],
      id: sequence,
      rowIds,
      rows,
      scope: params.scope.value,
      to: options.to,
      value: target.value,
    }
    /* A move that builds on an unsaved one is saved after it, so the server sees them in order. */
    const earlier = moves.value.filter(
      (other) =>
        !other.confirmed &&
        ((other.after !== null && rowIds.includes(other.after)) ||
          other.rowIds.some((id) => rowIds.includes(id) || id === after)),
    )
    forget(rowIds)
    moves.value = [...moves.value, entry]
    moved.value = { rowIds, to: options.to }
    const save = saveAfter(earlier, entry, anchor)
    saves.set(entry.id, save)
    void save.finally(() => {
      saves.delete(entry.id)
      void sync()
    })
    return true
  }

  async function saveAfter(
    earlier: TableBoardMove[],
    entry: TableBoardMove,
    anchor: GenericObject | null,
  ) {
    await Promise.all(earlier.map((other) => saves.get(other.id)))
    try {
      const result: unknown = await board.value?.onMove?.({
        after: anchor,
        context: params.context.value,
        rows: entry.rows,
        to: entry.value,
      })
      if (isRefused(result)) drop(entry.id)
      else patch([entry.id], { confirmed: true })
    } catch (error) {
      /* A later move of the same card replaces this one: its failure is no longer news. */
      const superseded = new Set(
        moves.value.filter((other) => other.id > entry.id).flatMap((other) => other.rowIds),
      )
      drop(entry.id)
      const failure = { after: entry.after, error, move: entry.id, to: entry.value }
      const next = new Map(failures.value)
      for (const id of entry.rowIds) {
        if (!superseded.has(id)) next.set(id, failure)
      }
      failures.value = next
      for (const key of [...entry.from, entry.to]) doubtful.add(key)
    }
  }

  function retry(rowId: string) {
    const failure = failures.value.get(rowId)
    if (!failure) return false
    const target = params.columns.value.find((column) => column.value === failure.to)
    const together = [...failures.value]
      .filter(([, other]) => other.move === failure.move)
      .map(([id]) => id)
    forget(together)
    return target ? move({ after: failure.after, rowIds: together, to: target.key }) : false
  }

  function forget(rowIds: readonly string[]) {
    if (!rowIds.some((id) => failures.value.has(id))) return
    const next = new Map(failures.value)
    for (const id of rowIds) next.delete(id)
    failures.value = next
  }

  function drop(id: number) {
    moves.value = moves.value.filter((entry) => entry.id !== id)
  }

  function patch(ids: readonly number[], values: Partial<TableBoardMove>) {
    moves.value = moves.value.map((entry) =>
      ids.includes(entry.id) ? { ...entry, ...values } : entry,
    )
  }

  /* ── handing over to the source ────────────────────────────── */
  const syncing = ref<boolean>(false)
  /** One per batch of moves the source has not caught up with. */
  const lagTimers = new Set<ReturnType<typeof setTimeout>>()

  /**
   * Asks the source again for the columns that changed, once nothing is held or being saved: a
   * column fetched between two moves would only show half of them.
   */
  async function sync() {
    const waiting = moves.value.some((entry) => !entry.confirmed) || heldRowIds.value.size > 0
    const saved = moves.value.filter((entry) => entry.confirmed && entry.askedAt === null)
    if (syncing.value || waiting || (!saved.length && !doubtful.size)) return

    syncing.value = true
    const askedAt = await momentAfterLastAnswer()
    const keys = new Set([...doubtful, ...saved.flatMap((entry) => [...entry.from, entry.to])])
    doubtful.clear()
    patch(
      saved.map((entry) => entry.id),
      { askedAt },
    )
    try {
      await params.refetch([...keys])
    } finally {
      syncing.value = false
    }
    void sync()

    const lagging = activeIds(saved.map((entry) => entry.id))
    if (!lagging.length) return
    const timer = setTimeout(() => {
      lagTimers.delete(timer)
      void askAgain(lagging)
    }, SOURCE_LAG_MS)
    lagTimers.add(timer)
  }

  /** Now, or a millisecond later when a column answered within this one: answers are told apart by time. */
  async function momentAfterLastAnswer() {
    const newest = Math.max(0, ...params.columns.value.map((column) => column.updatedAt))
    while (Date.now() <= newest) await new Promise((resolve) => setTimeout(resolve, 1))
    return Date.now()
  }

  /** The second and last time a lagging source is asked. */
  async function askAgain(ids: readonly number[]) {
    const lagging = moves.value.filter((entry) => activeIds(ids).includes(entry.id))
    if (!lagging.length) return
    patch(ids, { askedAt: await momentAfterLastAnswer(), final: true })
    await params.refetch([...new Set(lagging.flatMap((entry) => [...entry.from, entry.to]))])
  }

  function activeIds(ids: readonly number[]) {
    return activeTableBoardMoves({
      columns: params.columns.value,
      moves: moves.value,
      rowId: params.rowId,
    })
      .map((entry) => entry.id)
      .filter((id) => ids.includes(id))
  }

  watch(params.columns, (next) => {
    if (!moves.value.length) return
    moves.value = pruneTableBoardMoves({ columns: next, moves: moves.value, rowId: params.rowId })
  })

  onScopeDispose(() => {
    for (const timer of lagTimers) clearTimeout(timer)
  })

  const pendingRowIds = computed<ReadonlySet<string>>(
    () => new Set(moves.value.filter((entry) => !entry.confirmed).flatMap((entry) => entry.rowIds)),
  )

  return {
    canPickUp,
    columnOf,
    columns,
    failures,
    heldRowIds,
    hold,
    isManualOrder,
    isMovable,
    isSamePlace,
    move,
    moved,
    pendingRowIds,
    refusal,
    release,
    retry,
    rowsOf,
    syncing,
  }
}

/** `false`, or the `{ success: false }` many API clients answer with: the reader backed out. */
function isRefused(result: unknown) {
  return result === false || (isObject(result) && 'success' in result && result.success === false)
}
