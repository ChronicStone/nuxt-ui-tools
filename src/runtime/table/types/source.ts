import type {
  InfiniteData,
  QueryFunction,
  QueryKey,
  QueryMeta,
  UseQueryOptions,
} from '@tanstack/vue-query'

import type { QueryDefinition } from '../../shared/types/query'
import type { TableResolvedFilterGroup } from './filters'
import type {
  GenericObject,
  TableKnownFieldPath,
  TablePaginationState,
  TableSortKey,
  TableSortingRule,
  TableRowsFromSourceResult,
} from './utils'

/** Table name of the shared `QueryDefinition`, kept for public type compatibility. */
export type TableQueryDefinition<TData = unknown> = QueryDefinition<TData>

/**
 * Result of a query definition: what the table actually receives.
 *
 * A `select` wins, because TanStack hands its return value to the consumer in place of the
 * fetched data. Without one it is what the `queryFn` resolves to, or the data type of TanStack
 * options whose `queryFn` may be a ref or `skipToken` (Tuyau's `queryOptions()`).
 */
export type TableSourceQueryResult<TQuery> = TQuery extends {
  select: (...args: never[]) => infer TSelected
}
  ? Awaited<TSelected>
  : TQuery extends { queryFn: (...args: never[]) => infer TResult }
    ? Awaited<TResult>
    : TQuery extends UseQueryOptions<
          infer _TQueryFnData,
          infer _TError,
          infer TResult,
          infer _TQueryData,
          infer _TQueryKey
        >
      ? Awaited<TResult>
      : never

/** Row of a table query result: an array of rows, or a page (`{ rows }`). */
export type TableSourceRow<TResult> =
  TableRowsFromSourceResult<Awaited<TResult>> extends infer TRow
    ? TRow extends GenericObject
      ? TRow
      : GenericObject
    : GenericObject

export interface TableInfiniteQueryDefinition<TData = unknown> {
  queryKey: QueryKey
  queryFn: QueryFunction<TData, QueryKey, string | null>
  initialPageParam: string | null
  getNextPageParam: (
    lastPage: TData,
    allPages: TData[],
    lastPageParam: string | null,
    allPageParams: (string | null)[],
  ) => string | null | undefined
  enabled?: boolean
  meta?: QueryMeta
  staleTime?: number
  gcTime?: number
  refetchOnWindowFocus?: boolean
  initialData?: InfiniteData<TData, string | null> | (() => InfiniteData<TData, string | null>)
}

export type TableSourceMode = 'client' | 'remote'

export interface TableSourceExecutionResult<
  TRow extends GenericObject = GenericObject,
  TKey extends string = string,
> {
  rows: TRow[]
  rowCount: number
  facets?: TableFacetResult<TKey>[]
}

/**
 * How a page counted the rows that match: the count a server actually used, which can be lower
 * than the one requested (`drizzle-resource` lowers `exact` to `capped` above its `maxCount`).
 *
 * - `none`: no count, `rowCount` is `null`; offset pages say whether more follow in `hasNextPage`.
 * - `exact`: `rowCount` is the total.
 * - `capped`: the server counted up to a cap. `exact: false` means the cap was hit and more rows
 *   match than `rowCount` (shown as `10,000+`); `exact: true` means `rowCount` is the total.
 * - `estimated`: `rowCount` is an estimate (shown as `~10,000`).
 */
export type TablePageCount =
  | { count: 'none'; rowCount: null }
  | { count: 'exact'; rowCount: number }
  | {
      count: 'capped'
      rowCount: number
      /** `false` when the cap was hit: more rows match than `rowCount`. */
      exact: boolean
    }
  | { count: 'estimated'; rowCount: number }

/**
 * Page info of an offset page. A server that leaves out `count` is read as `exact` when
 * `rowCount` is a number. With a `capped`, `estimated`, or `none` count, `hasNextPage` decides
 * whether the next page opens, since `rowCount` does not reach the last page.
 */
export type TableOffsetPageInfo = {
  mode: 'offset'
  pageIndex: number
  pageSize: number
  hasNextPage: boolean
} & TablePageCount

export interface TableOffsetPageResult<
  TRow extends GenericObject = GenericObject,
  TKey extends string = string,
> {
  rows: TRow[]
  pageInfo: TableOffsetPageInfo
  facets?: TableFacetResult<TKey>[]
}

export type TableCursorPageInfo = {
  mode: 'cursor'
  pageSize: number
  nextCursor: string | null
} & TablePageCount

export interface TableCursorPageResult<
  TRow extends GenericObject = GenericObject,
  TKey extends string = string,
> {
  rows: TRow[]
  pageInfo: TableCursorPageInfo
  facets?: TableFacetResult<TKey>[]
}

export interface TableGlobalFacetDescriptor<TKey extends string = string> {
  key: TKey
  mode?: 'exclude-self' | 'include-self'
  limit?: number
  /** Also count the rows where the field is empty (`missing`): set for filters with `source.none`. */
  missing?: boolean
}

export interface TableFacetRequestDescriptor<TKey extends string = string> {
  key: TKey
  mode?: 'exclude-self' | 'include-self'
  search?: string
  limit?: number
  cursor?: string | null
  /**
   * Values to count, and only these. Filters loading options page by page (`source.remote`) send
   * the values of one loaded page, since no single request can know every value.
   */
  values?: readonly (string | number | boolean)[]
  /** Also count the rows where the field is empty (`missing`): set for filters with `source.none`. */
  missing?: boolean
}

export interface TableFacetOptionResult<TValue = unknown> {
  value: TValue
  count: number
}

export interface TableFacetResult<TKey extends string = string, TValue = unknown> {
  key: TKey
  options: TableFacetOptionResult<TValue>[]
  /**
   * `ok` when absent. `skipped` means the server did not count this facet, because the
   * request's count went past its cap (`reason: 'above-cap'`); its `options` are empty.
   * Filters then show their options without counts, and say why.
   */
  status?: 'ok' | 'skipped'
  reason?: 'above-cap'
  /** Rows where the field is empty; counts the `source.none` entry. */
  missing?: number
  nextCursor?: string | null
  total?: number
}

export interface TableFacetExecutionResult<TKey extends string = string, TValue = unknown> {
  facets: TableFacetResult<TKey, TValue>[]
}

export interface TableSourceSearchRequest<TRow extends GenericObject = GenericObject> {
  value: string
  fields: TableKnownFieldPath<TRow>[]
}

export interface TableSourceRequestContext<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TSortKey extends string = TableSortKey<TRow>,
> {
  pagination: TablePaginationState
  sorting: TableSortingRule<TSortKey>[]
  filters: TableResolvedFilterGroup<TableKnownFieldPath<TRow> | string>
  search: TableSourceSearchRequest<TRow>
  context: TContext
  facets?: TableGlobalFacetDescriptor<TableKnownFieldPath<TRow> | string>[]
}

export interface TableRemoteSourceRequest<
  TRow extends GenericObject = GenericObject,
  TSortKey extends string = TableSortKey<TRow>,
> {
  pagination?: Exclude<TablePaginationState, { mode: 'none' }>
  sorting: TableSortingRule<TSortKey>[]
  filters: TableResolvedFilterGroup<TableKnownFieldPath<TRow> | string>[]
  search: TableSourceSearchRequest<TRow>
  facets?: TableGlobalFacetDescriptor<TableKnownFieldPath<TRow> | string>[]
}

export interface TableFacetsContext<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow> | string,
> {
  filters: TableResolvedFilterGroup<TKey>
  search: TableSourceSearchRequest<TRow>
  context: TContext
  facets: TableFacetRequestDescriptor<TKey>[]
}

export interface TableClientSource<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TResult = TableSourceExecutionResult<TRow> | TRow[],
> {
  mode?: 'client'
  query: (ctx: TableSourceRequestContext<TRow, TContext>) => TableQueryDefinition<TResult>
}

export type TableRemoteFacetSource<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow> | string,
> =
  | true
  | ((
      ctx: TableFacetsContext<TRow, TContext, TKey>,
    ) => TableQueryDefinition<TableFacetExecutionResult<TKey>>)

export interface TableRemoteSource<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TResult =
    | TableSourceExecutionResult<TRow, TableKnownFieldPath<TRow> | string>
    | TableOffsetPageResult<TRow, TableKnownFieldPath<TRow> | string>
    | TableCursorPageResult<TRow, TableKnownFieldPath<TRow> | string>,
> {
  mode: 'remote'
  query: (
    request: TableRemoteSourceRequest<TRow>,
    context: TContext,
  ) => TableQueryDefinition<TResult>
  facets?: TableRemoteFacetSource<TRow, TContext>
}

export type TableSource<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TResult = TableSourceExecutionResult<TRow> | TRow[],
> =
  | TableClientSource<
      TRow,
      TContext,
      Extract<TResult, TableSourceExecutionResult<TRow> | TRow[]> extends never
        ? TableSourceExecutionResult<TRow> | TRow[]
        : Extract<TResult, TableSourceExecutionResult<TRow> | TRow[]>
    >
  | TableRemoteSource<
      TRow,
      TContext,
      Extract<
        TResult,
        | TableSourceExecutionResult<TRow, TableKnownFieldPath<TRow> | string>
        | TableOffsetPageResult<TRow, TableKnownFieldPath<TRow> | string>
        | TableCursorPageResult<TRow, TableKnownFieldPath<TRow> | string>
      > extends never
        ?
            | TableSourceExecutionResult<TRow, TableKnownFieldPath<TRow> | string>
            | TableOffsetPageResult<TRow, TableKnownFieldPath<TRow> | string>
            | TableCursorPageResult<TRow, TableKnownFieldPath<TRow> | string>
        : Extract<
            TResult,
            | TableSourceExecutionResult<TRow, TableKnownFieldPath<TRow> | string>
            | TableOffsetPageResult<TRow, TableKnownFieldPath<TRow> | string>
            | TableCursorPageResult<TRow, TableKnownFieldPath<TRow> | string>
          >
    >

export type NormalizeTableSource<TSource, TContext extends GenericObject> = TSource extends {
  mode: 'remote'
}
  ? TableRemoteSource<InferTableSourceRow<TSource>, TContext, ExtractTableSourceResult<TSource>>
  : TableClientSource<InferTableSourceRow<TSource>, TContext, ExtractTableSourceResult<TSource>>

type ExtractQueryResult<TQuery> = TQuery extends {
  queryFn?: (...args: never[]) => Promise<infer TResult> | (infer TResult)
}
  ? Awaited<TResult>
  : TQuery extends TableQueryDefinition<infer TResult>
    ? Awaited<TResult>
    : never

export type ExtractTableSourceResult<TSource> = TSource extends {
  query: (...args: never[]) => infer TQuery
}
  ? ExtractQueryResult<TQuery>
  : never

type NormalizeSourceRow<TRow> = TRow extends GenericObject ? TRow : GenericObject

export type InferTableSourceRow<TSource> = NormalizeSourceRow<
  TableRowsFromSourceResult<ExtractTableSourceResult<TSource>>
>
