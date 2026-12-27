import type { ComputedRef, Ref } from 'vue'

import type {
  LazyTextValue,
  NestedPaths,
  Prettify,
  RenderableType,
  UnionToIntersection,
} from '../../shared'
import type { TableApi } from './table-api'

export { type ComputedRef, type Ref } from 'vue'
export type {
  LazyTextValue,
  MaybePromise,
  NestedPaths,
  Prettify,
  RenderableType,
  UnionToIntersection,
} from '../../shared'

export type GenericObject = object

/** Runtime records retain arbitrary decoded values while keeping dictionary ownership explicit. */
export type TableRuntimeRecord = import('../../shared/types/utils').GenericObject

export type TypeFromPath<
  TValue,
  TPath extends string,
> = TPath extends `${infer THead}.${infer TRest}`
  ? THead extends keyof TValue
    ? TypeFromPath<TValue[THead], TRest>
    : never
  : TPath extends keyof TValue
    ? TValue[TPath]
    : never

export type TableLayout = 'table' | 'grid' | 'board'
/** The layouts that show one page of rows. A board pages each of its columns, by `board.pageSize`. */
export type TablePagedLayout = Exclude<TableLayout, 'board'>
export type TableTextValue = LazyTextValue

export type TableColumnPinned = 'left' | 'right'

export type TableColumnAlign = 'left' | 'center' | 'right'

type FallbackIfNever<TValue, TFallback> = [TValue] extends [never] ? TFallback : TValue

export type TableFieldPath<TRow extends GenericObject> = FallbackIfNever<
  Extract<NestedPaths<TRow>, string>,
  string
>

export type TableKnownFieldPath<TRow extends GenericObject> = TableFieldPath<TRow>

export type TableFieldValue<
  TRow extends GenericObject,
  TField extends TableFieldPath<TRow>,
> = TField extends string ? TypeFromPath<TRow, TField> : never

export type TableSortKey<TRow extends GenericObject> = TableFieldPath<TRow>

export type TableRowKey<TRow extends GenericObject> = TableFieldPath<TRow> | TableFieldPath<TRow>[]

export type TableSortingDirection = 'asc' | 'desc'

export interface TableSortingRule<TKey extends string = string> {
  key: TKey
  dir: TableSortingDirection
}

/**
 * How a table asks its source to count the rows that match, sent as `pagination.count`.
 *
 * - `none`: no count; the footer pages with `hasNextPage` and shows no total.
 * - `exact`: count every row.
 * - `capped`: count up to the server's cap (`10,000+` above it).
 * - `estimated`: the database's estimate (`~10,000`).
 *
 * The server may answer with a cheaper count than the one asked: the table follows what each page
 * reports in `pageInfo.count`.
 */
export type TableCountMode = 'none' | 'exact' | 'capped' | 'estimated'

export interface TableOffsetPaginationRequest {
  mode: 'offset'
  /** One-based page number. */
  pageIndex: number
  pageSize: number
  count: TableCountMode
}

export interface TableCursorPaginationRequest {
  mode: 'cursor'
  cursor: string | null
  pageSize: number
  count: TableCountMode
}

export interface TableNoPaginationRequest {
  mode: 'none'
}

export type TablePaginationState =
  | TableOffsetPaginationRequest
  | TableCursorPaginationRequest
  | TableNoPaginationRequest

export interface TableRowRenderParams<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TPageContext extends GenericObject = GenericObject,
> {
  row: TRow
  index: number
  context: TContext
  pageContext: TPageContext
  tableApi: TableApi
  layout: TableLayout
}

/** What a grid card knows of its row's selection, to place a control of its own. */
export interface TableGridSelection {
  /** Whether rows can be selected: the table has selection on. */
  enabled: boolean
  selected: boolean
  toggle: (options?: { shiftKey?: boolean }) => void
  /** The library's checkbox for this card, named after the row. It renders nothing without selection. */
  renderControl: () => RenderableType
}

export interface TableGridRenderParams<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TPageContext extends GenericObject = GenericObject,
> extends TableRowRenderParams<TRow, TContext, TPageContext> {
  selection: TableGridSelection
}

export interface TableGridSortOption<TKey extends string = string> {
  label: string | (() => RenderableType)
  key: TKey
}

export type TableDefaultSort<TKey extends string = string> =
  | TKey
  | {
      key: TKey
      dir: TableSortingDirection
    }

export interface TableSchemaRefLike<TValue> {
  value: TValue
}

export type MaybeComputedRef<TValue> = TValue | Ref<TValue> | ComputedRef<TValue> | (() => TValue)

export type TableSchemaSource<TSchema> = TSchema | TableSchemaRefLike<TSchema> | (() => TSchema)

export type TableRowsFromSourceResult<TResult> = TResult extends readonly (infer TRow)[]
  ? TRow
  : TResult extends { rows: readonly (infer TRow)[] }
    ? TRow
    : never

export type TableResolvedSchema<TSchema> = TSchema extends () => infer TValue
  ? TValue
  : TSchema extends { value: infer TValue }
    ? TValue
    : TSchema

type MergeContextItem<TItem> = TItem extends {
  key: infer TKey extends string
  query: (...args: any[]) => import('@tanstack/vue-query').UseQueryOptions<infer TValue>
}
  ? { [K in TKey]: Awaited<TValue> }
  : NonNullable<unknown>

type MergeContextItemUnion<TItem> = UnionToIntersection<MergeContextItem<TItem>>

type ExtractSourceResult<TSchema> =
  TableResolvedSchema<TSchema> extends {
    source: infer TSource
  }
    ? import('./source').ExtractTableSourceResult<TSource>
    : never

type NormalizeExtractedRow<TRow> = TRow extends GenericObject ? TRow : GenericObject

export type ExtractTableRow<TSchema> = NormalizeExtractedRow<
  TableRowsFromSourceResult<ExtractSourceResult<TSchema>>
>

export type ExtractTableContextData<TSchema> = Prettify<
  TableResolvedSchema<TSchema> extends { context?: infer TItems extends unknown[] }
    ? MergeContextItemUnion<TItems[number]>
    : NonNullable<unknown>
>

export type ExtractTablePageContextData<TSchema> = Prettify<
  TableResolvedSchema<TSchema> extends { pageContext?: infer TItems extends unknown[] }
    ? MergeContextItemUnion<TItems[number]>
    : NonNullable<unknown>
>
