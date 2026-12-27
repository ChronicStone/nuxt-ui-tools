import type { ComputedRef } from 'vue'

import type { TableRowSummarySchema } from './layout'
import type {
  GenericObject,
  MaybePromise,
  RenderableType,
  TableDefaultSort,
  TableGridRenderParams,
  TableGridSortOption,
  TableKnownFieldPath,
  TableSortKey,
  TableTextValue,
  TypeFromPath,
} from './utils'

/** A value a board column can stand for. `null` is the column of rows whose field is empty. */
export type TableBoardValue = string | number | boolean | null

/** One column of a board: one value of the `groupBy` field. */
export interface TableBoardColumn<TValue extends TableBoardValue = TableBoardValue> {
  /** The field's value for the cards of this column; `null` gathers the rows that have none. */
  value: TValue | null
  label: TableTextValue
  /** Colour of the mark before the label: a Nuxt UI colour name or any CSS colour. */
  color?: string
  /** Icon shown instead of the dot, in the column's `color` when it has one. */
  icon?: string
  /** How many cards the column should hold. Shown as « 6 / 5 »; it warns and never blocks. */
  limit?: number
  /** Starts folded to a strip. A column the reader has folded or opened keeps that state. */
  collapsed?: boolean
  /**
   * What the column says while it has no card: name the records, « No signed contract ». A column
   * the search or a filter emptied says so instead.
   */
  empty?: TableTextValue
}

/**
 * The library's card, described the way `table.summary` describes a row.
 *
 * @example
 * card: {
 *   title: ({ row }) => row.name,
 *   details: ({ row }) => [row.reference, row.city],
 *   to: ({ row }) => `/accounts/${row.id}`,
 * }
 */
export interface TableBoardCardSchema<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TPageContext extends GenericObject = GenericObject,
> extends Omit<TableRowSummarySchema<TRow, TContext, TPageContext>, 'enabled'> {
  /** A last line under the details: an amount, a due date, an owner. */
  footer?: (params: TableGridRenderParams<TRow, TContext, TPageContext>) => RenderableType
}

/** What `board.onMove` receives when cards are dropped. */
export interface TableBoardMoveParams<
  TRow extends GenericObject = GenericObject,
  TValue extends TableBoardValue = TableBoardValue,
  TContext extends GenericObject = GenericObject,
> {
  /** The moved rows as they were before the move. One card, or the whole selection it was part of. */
  rows: TRow[]
  /** The value of the column they landed in: what to save. */
  to: TValue | null
  /**
   * The card they landed under, `null` at the top of the column. Only meaningful while the board is
   * in its manual order; otherwise always `null`.
   */
  after: TRow | null
  context: TContext
}

export interface TableBoardOptions<
  TRow extends GenericObject,
  TKey extends string,
  TValue extends TableBoardValue,
  TContext extends GenericObject,
  TPageContext extends GenericObject,
  TSortKey extends string,
  TData,
> {
  /** Where the board is offered: a boolean, a responsive string, or a getter returning either. */
  enabled?: boolean | string | (() => boolean | string)
  /** The row field whose value decides a card's column. */
  groupBy: TKey
  /** The columns, in order. A function receives the table's `context`, for columns that are data. */
  columns:
    | readonly TableBoardColumn<TValue>[]
    | ((params: { context: TContext }) => readonly TableBoardColumn<TValue>[])
  /** The library's card. Use `renderItem` instead to draw your own. */
  card?: TableBoardCardSchema<TRow, TContext, TPageContext>
  /** Draws a card yourself; it receives what `grid.renderItem` receives. */
  renderItem?: (params: TableGridRenderParams<TRow, TContext, TPageContext>) => RenderableType
  /**
   * Saves a move. Its presence is what makes cards movable: by dragging, from the card's menu and
   * from the keyboard.
   *
   * The move is optimistic: the card is already in its new column when this runs, and the counts
   * have followed. When it resolves, the columns involved are refetched. When it rejects, the card
   * goes back with an error and a retry. Return `false` or `{ success: false }` to send it back
   * without an error, for a dialog the reader cancelled.
   *
   * @example
   * onMove: ({ rows, to }) => api.contracts.update({ ids: rows.map((row) => row.id), stage: to })
   */
  onMove?: (params: TableBoardMoveParams<TRow, TValue, TContext>) => MaybePromise<unknown>
  /**
   * Whether a card may go to a column. Return `false`, or the reason as text to show it on that
   * column. A card no column accepts cannot be picked up.
   */
  canMove?: (params: { row: TRow; to: TValue | null; context: TContext }) => boolean | string
  /**
   * The field that stores a card's place in its column. Set it to let cards be arranged by hand:
   * the board is then sorted on it by default and `onMove` receives `after`. Without it, a drop
   * chooses a column and the sort places the card.
   */
  manualOrder?: TSortKey
  /** Adds a « + » to every column header. Receives the column's value, to prefill the new record. */
  onCreate?: (params: { value: TValue | null; context: TContext }) => void
  /**
   * Text beside a column's count, such as a total. `rows` are the cards loaded so far; read `data`,
   * the column's first server page, for a total that covers all of them.
   */
  summary?: (params: {
    value: TValue | null
    rows: TRow[]
    count: number | null
    data: TData | undefined
  }) => RenderableType
  sortOptions?: TableGridSortOption<TSortKey>[]
  defaultSorting?: TableDefaultSort<TSortKey>
  /** Cards each column loads at a time from a remote source. More load as it scrolls. @default 20 */
  pageSize?: number
  renderSkeleton?: () => RenderableType
}

type IsAny<TValue> = 0 extends 1 & TValue ? true : false

type BoardFieldValue<TRow extends GenericObject, TKey extends string> =
  IsAny<TypeFromPath<TRow, TKey>> extends true
    ? TableBoardValue
    : Extract<TypeFromPath<TRow, TKey>, string | number | boolean>

/**
 * Shows the records as a board: one column per value of a field, one card per record.
 *
 * Each column is the table's own source asked for one value of the field, with its own paging, so
 * counts are true and no column waits for another. Search, filters, row actions and selection work
 * as in the other layouts.
 *
 * @example
 * board: {
 *   groupBy: 'stage',
 *   columns: [
 *     { value: 'draft', label: 'Draft' },
 *     { value: 'signed', label: 'Signed', color: 'success' },
 *   ],
 *   card: { title: ({ row }) => row.account },
 *   onMove: ({ rows, to }) => api.setStage(rows.map((row) => row.id), to),
 * }
 */
export type TableBoardSchema<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TPageContext extends GenericObject = GenericObject,
  TSortKey extends string = TableSortKey<TRow>,
  TData = unknown,
> =
  string extends TableKnownFieldPath<TRow>
    ? TableBoardOptions<TRow, string, TableBoardValue, TContext, TPageContext, TSortKey, TData>
    : {
        [TKey in TableKnownFieldPath<TRow>]: [BoardFieldValue<TRow, TKey>] extends [never]
          ? never
          : TableBoardOptions<
              TRow,
              TKey,
              BoardFieldValue<TRow, TKey>,
              TContext,
              TPageContext,
              TSortKey,
              TData
            >
      }[TableKnownFieldPath<TRow>]

/** A column as the board shows it now, the reader's unsaved moves included. */
export interface TableBoardColumnState<
  TRow extends GenericObject = GenericObject,
> extends TableBoardColumn {
  /** The column's value as text, `~none` for the column of rows without one. */
  key: string
  rows: TRow[]
  /** Cards the column holds, loaded or not; `null` while unknown. */
  count: number | null
  /** False when the server only counted up to a cap or estimated. */
  countExact: boolean
  /** The reader folded it, it starts folded, or their filter leaves it out. */
  collapsed: boolean
  /**
   * The filter on `groupBy` leaves it out. It stays as a folded strip, where cards can be dropped,
   * and opening it adds its value to the filter.
   */
  filteredOut: boolean
  hasNextPage: boolean
  /** Its first cards are on their way. */
  isLoading: boolean
  isLoadingMore: boolean
  isFetching: boolean
  error: unknown
  /** The source's answer for the first page, as `board.summary` receives it. */
  data: unknown
}

/** A move that was refused by `onMove`, kept with the card until it is retried or moved again. */
export interface TableBoardMoveFailure {
  /** The move that failed: cards refused together share it, and are retried together. */
  move: number
  error: unknown
  to: TableBoardValue
  after: string | null
}

/**
 * The board, for a page that drives it. With no `board` in the schema, `columns` is empty and
 * nothing here has an effect.
 */
export interface TableBoardApi<TRow extends GenericObject = GenericObject> {
  columns: ComputedRef<TableBoardColumnState<TRow>[]>
  /**
   * Moves cards as a drop does: at once on screen, then through `onMove`. Returns `false` when the
   * board refuses, because `canMove` does or the cards are already there.
   */
  move: (options: {
    rowIds: string[]
    to: TableBoardValue
    /** Row id to land under; `null` for the top. Only read in manual order. */
    after?: string | null
  }) => boolean
  setCollapsed: (value: TableBoardValue, collapsed: boolean) => void
  /** Loads a column's next cards, as scrolling to its end does. */
  loadMore: (value: TableBoardValue) => void
}
