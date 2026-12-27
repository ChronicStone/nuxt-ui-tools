import { isObject } from '../../../shared/utils/predicate'
import type { GenericObject, TableBoardValue, TableSortingRule } from '../../types'
import { sortClientRows } from '../client-query'
import { getTableRowValue } from '../rows'

/** What a column holds according to its source, before any move the reader made. */
export interface TableBoardBaseColumn {
  key: string
  rows: GenericObject[]
  /** `null` while the source has not said. */
  count: number | null
  /** When the source last answered, in epoch milliseconds; `0` before it did. */
  updatedAt: number
}

/** A move the reader made and the board has not yet seen reflected by the source. */
export interface TableBoardMove {
  id: number
  rowIds: string[]
  /** The rows as they were on screen before the move, by position in `rowIds`. */
  rows: GenericObject[]
  /** Column keys the rows left. */
  from: string[]
  /** Column key the rows went to. */
  to: string
  /** That column's value, written on the moved rows. */
  value: TableBoardValue
  /** Row id they landed under; `null` for the top. Ignored while the board is sorted by a field. */
  after: string | null
  /** Identifies the filters, search and sort the move was made under. */
  scope: string
  /** False while `onMove` runs. */
  confirmed: boolean
  /** When the columns were asked again after the confirmation; answers older than this are stale. */
  askedAt: number | null
  /** The source was asked twice and still disagrees: it has the last word. */
  final: boolean
}

export interface TableBoardReplayOptions<TColumn extends TableBoardBaseColumn> {
  columns: readonly TColumn[]
  moves: readonly TableBoardMove[]
  groupBy: string
  /** The board's sort, or `null` while cards keep the place they were dropped at. */
  sorting: TableSortingRule | null
  /** Current filters, search and sort, as in `TableBoardMove.scope`. */
  scope: string
  rowId: (row: GenericObject) => string
}

/**
 * Replays the reader's moves over what the source last returned. This is the whole of the
 * optimistic update: nothing is written to the cached pages, so a page that lands meanwhile cannot
 * undo a move, and dropping a move from the list is all it takes to send its cards back.
 *
 * Only a card's latest move counts, and only until the source agrees with it. Counts follow the
 * cards: a column that listed one loses it, the column it lands in gains it unless the source
 * already counted it there.
 */
export function replayTableBoardMoves<TColumn extends TableBoardBaseColumn>(
  options: TableBoardReplayOptions<TColumn>,
): TColumn[] {
  const moves = activeTableBoardMoves(options)
  if (!moves.length) return [...options.columns]

  const columns = options.columns.map((column) => ({ ...column, rows: [...column.rows] }))
  for (const move of moves) {
    const moving = new Set(move.rowIds)
    const target = columns.find((column) => column.key === move.to)
    const latest = new Map<string, GenericObject>()
    const { askedAt } = move
    const isFresh = (column: TableBoardBaseColumn) =>
      askedAt !== null && column.updatedAt >= askedAt
    /** Cards the target's own count already includes. */
    const counted = new Set<string>()
    /** Cards the source still counts in their old column, asked after the save. */
    const lagging = new Set<string>()

    for (const column of columns) {
      const kept: GenericObject[] = []
      for (const row of column.rows) {
        const id = options.rowId(row)
        if (!moving.has(id)) {
          kept.push(row)
          continue
        }
        if (column === target) {
          counted.add(id)
        } else {
          addToCount(column, -1)
          if (isFresh(column)) lagging.add(id)
        }
        /* The source's own copy is newer than the one kept with the move. */
        if (!latest.has(id) || column === target) latest.set(id, row)
      }
      column.rows = kept
    }
    if (!target) continue

    /* Under other filters than the move's, a card no column lists is one they leave out. */
    const placed = move.rowIds.flatMap((id, index) => {
      const row = latest.get(id) ?? (move.scope === options.scope ? move.rows[index] : undefined)
      return row ? [{ id, row: withRowValue(row, options.groupBy, move.value) }] : []
    })
    /* A target that answered since the save counts the card even when it is past its loaded page. */
    addToCount(
      target,
      placed.filter(({ id }) => !counted.has(id) && (!isFresh(target) || lagging.has(id))).length,
    )

    if (options.sorting) {
      for (const { row } of placed) {
        target.rows.splice(sortedIndex(target.rows, row, options.sorting), 0, row)
      }
      continue
    }
    const anchor =
      move.after === null ? -1 : target.rows.findIndex((row) => options.rowId(row) === move.after)
    const at = move.after !== null && anchor === -1 ? target.rows.length : anchor + 1
    target.rows.splice(at, 0, ...placed.map(({ row }) => row))
  }
  return columns
}

/** The moves still to replay: each card's latest one, unless the source already shows it. */
export function activeTableBoardMoves(
  options: Pick<TableBoardReplayOptions<TableBoardBaseColumn>, 'columns' | 'moves' | 'rowId'>,
): TableBoardMove[] {
  if (!options.moves.length) return []
  const listed = listedIn(options)
  const decided = new Set<string>()
  const active: TableBoardMove[] = []
  for (const move of [...options.moves].reverse()) {
    const rest = keepRows(
      move,
      (rowId) =>
        !decided.has(rowId) && !isSettled({ columns: options.columns, listed, move, rowId }),
    )
    for (const id of move.rowIds) decided.add(id)
    if (rest) active.unshift(rest)
  }
  return active
}

/**
 * Forgets the moves the source has caught up with. A saved move also ends the earlier ones of the
 * same card; an unsaved one does not, since the board falls back to them if it is refused.
 */
export function pruneTableBoardMoves(
  options: Pick<TableBoardReplayOptions<TableBoardBaseColumn>, 'columns' | 'moves' | 'rowId'>,
): TableBoardMove[] {
  const listed = listedIn(options)
  const replaced = new Set<string>()
  const unsaved = new Set<string>()
  const kept: TableBoardMove[] = []
  for (const move of [...options.moves].reverse()) {
    const rest = keepRows(
      move,
      (rowId) =>
        !replaced.has(rowId) &&
        (unsaved.has(rowId) || !isSettled({ columns: options.columns, listed, move, rowId })),
    )
    for (const id of move.rowIds) (move.confirmed ? replaced : unsaved).add(id)
    if (rest) kept.unshift(rest)
  }
  return kept
}

/** The move reduced to some of its rows; the same object when it keeps them all. */
function keepRows(
  move: TableBoardMove,
  keeps: (rowId: string) => boolean,
): TableBoardMove | undefined {
  const indexes = move.rowIds.flatMap((id, index) => (keeps(id) ? [index] : []))
  if (!indexes.length) return undefined
  if (indexes.length === move.rowIds.length) return move
  return {
    ...move,
    rowIds: indexes.map((index) => move.rowIds[index] ?? ''),
    rows: indexes.map((index) => move.rows[index] ?? {}),
  }
}

/** The columns that list each moved card, according to the source. */
function listedIn(
  options: Pick<TableBoardReplayOptions<TableBoardBaseColumn>, 'columns' | 'moves' | 'rowId'>,
) {
  const moved = new Set(options.moves.flatMap((move) => move.rowIds))
  const listed = new Map<string, Set<string>>()
  for (const column of options.columns) {
    for (const row of column.rows) {
      const id = options.rowId(row)
      if (!moved.has(id)) continue
      const keys = listed.get(id) ?? new Set<string>()
      listed.set(id, keys.add(column.key))
    }
  }
  return listed
}

/**
 * Whether the source now shows this card where the reader put it. Both ends must have answered
 * since the move was saved, or a card could vanish between two answers; and the old column must no
 * longer list it, or a search index that lags behind the database would send it back.
 */
function isSettled(options: {
  columns: readonly TableBoardBaseColumn[]
  listed: ReadonlyMap<string, ReadonlySet<string>>
  move: TableBoardMove
  rowId: string
}): boolean {
  const { move } = options
  const { askedAt } = move
  if (!move.confirmed || askedAt === null) return false
  /* `updatedAt: 0` is a column nothing was ever asked for, such as a folded one. */
  const answered = options.columns.every(
    (column) =>
      (column.key !== move.to && !move.from.includes(column.key)) ||
      column.updatedAt === 0 ||
      column.updatedAt >= askedAt,
  )
  if (!answered) return false
  if (move.final) return true
  const keys = options.listed.get(options.rowId)
  return !keys || [...keys].every((key) => key === move.to)
}

/** Copies a row with one field changed, nested paths included; the same row when nothing changes. */
export function withRowValue<TRow extends GenericObject>(
  row: TRow,
  path: string,
  value: TableBoardValue,
): TRow {
  if (getTableRowValue({ path, row }) === value) return row
  const [head = '', ...rest] = path.split('.')
  if (!rest.length) return { ...row, [head]: value }
  const nested: unknown = getTableRowValue({ path: head, row })
  const child: GenericObject = isObject(nested) ? { ...nested } : {}
  return { ...row, [head]: withRowValue(child, rest.join('.'), value) }
}

/** Where a row belongs in rows already sorted by the source, after the ones it ties with. */
function sortedIndex(
  rows: readonly GenericObject[],
  row: GenericObject,
  sorting: TableSortingRule,
): number {
  let low = 0
  let high = rows.length
  while (low < high) {
    const middle = (low + high) >> 1
    const other = rows[middle]
    if (!other) break
    const [first] = sortClientRows({ rows: [other, row], sorting: [sorting] })
    if (first === other) low = middle + 1
    else high = middle
  }
  return low
}

function addToCount(column: { count: number | null }, delta: number) {
  if (column.count !== null) column.count = Math.max(0, column.count + delta)
}
