import type { ComputedRef, WritableComputedRef } from 'vue'

import type { useTableData } from '../composables/use-table-data'
import type { useTablePagination } from '../composables/use-table-pagination'
import type { TableBoardApi } from './board'
import type { TableFilterState } from './query-state'
import type { TableSchemaView } from './schema'
import type { TableRowCountFlags } from './state'
import type { TableExpansionApi } from './tree'
import type {
  ExtractTableContextData,
  ExtractTablePageContextData,
  ExtractTableRow,
  TableLayout,
  TablePaginationState,
  TableSortingDirection,
  TableSortingRule,
} from './utils'

export interface PublicTableQueryState {
  layout: TableLayout
  pagination: TablePaginationState
  sorting: { sortKey: string; sortDirection: 'asc' | 'desc' } | null
  filters: TableFilterState
}

export interface TableRefreshResult {
  data?: unknown
  error?: unknown
}

export type TableLoadMoreResult = Awaited<
  ReturnType<ReturnType<typeof useTablePagination>['loadMore']>
>

/**
 * Offset pagination. With a `capped`, `estimated`, or `none` count (`isExact: false`),
 * `totalCount` is not the total and `pageCount` counts the pages known so far: `hasNextPage`
 * follows the server, so paging goes on past the cap. Format the count with `formatRowCount`.
 */
export interface TableOffsetPaginationApi {
  mode: 'offset'
  state: ComputedRef<
    TableRowCountFlags & {
      mode: 'offset'
      pageIndex: number
      pageSize: number
      /** Pages known to exist: every page with an exact count, else up to the next one the server reported. */
      pageCount: number
      loadedCount: number
      /** Rows that match: the total, a floor (`isCapped`), or an estimate (`isEstimated`). */
      totalCount: number
      hasNextPage: boolean
      hasPreviousPage: boolean
    }
  >
  pageSizeOptions: ComputedRef<number[]>
  setPage: (page: number) => void
  setPageSize: (pageSize: number) => void
  next: () => void
  previous: () => void
  reset: () => void
}

export interface TableCursorPaginationApi {
  mode: 'cursor'
  state: ComputedRef<
    TableRowCountFlags & {
      mode: 'cursor'
      loadedCount: number
      totalCount: number | null
      hasNextPage: boolean
      isLoadingMore: boolean
      loadMoreError: unknown
    }
  >
  loadMore: () => Promise<TableLoadMoreResult>
  reset: () => void
}

export interface TableNoPaginationApi {
  mode: 'none'
  state: ComputedRef<
    TableRowCountFlags & {
      mode: 'none'
      loadedCount: number
      totalCount: number | null
    }
  >
  reset: () => void
}

export type TablePaginationApi<TSchema> = TSchema extends { pagination: false }
  ? TableNoPaginationApi
  : TSchema extends { pagination: { mode: 'cursor' } }
    ? TableCursorPaginationApi
    : TSchema extends { pagination?: infer TPagination }
      ? TPagination extends false
        ? TableNoPaginationApi
        : TPagination extends { mode: 'cursor' }
          ? TableCursorPaginationApi
          : TableOffsetPaginationApi
      : TableOffsetPaginationApi

export interface TableApi<TSchema = TableSchemaView> {
  state: {
    layout: ComputedRef<TableLayout>
    query: ComputedRef<PublicTableQueryState>
    initialized: ComputedRef<boolean>
    isEmpty: ComputedRef<boolean>
    isLoading: ComputedRef<boolean>
    isRefreshing: ComputedRef<boolean>
  }
  data: {
    rows: ComputedRef<ExtractTableRow<TSchema>[]>
    rowCount: ComputedRef<number | null>
    loadedRowCount: ComputedRef<number>
    totalRowCount: ComputedRef<number | null>
    rawRows: ComputedRef<ExtractTableRow<TSchema>[]>
    rawRowCount: ComputedRef<number | null>
    /**
     * Every row that passes the filters and the search, sorted, before pagination. Client sources
     * only; `undefined` for remote sources, which never hold the whole result.
     */
    filteredRows: ComputedRef<ExtractTableRow<TSchema>[] | undefined>
    context: ComputedRef<ExtractTableContextData<TSchema>>
    pageContext: ComputedRef<ExtractTablePageContextData<TSchema>>
    requestContext: ReturnType<typeof useTableData>['requestContext']
    error: ReturnType<typeof useTableData>['error']
    status: ReturnType<typeof useTableData>['status']
    refresh: ReturnType<ReturnType<typeof useTableData>['refreshData']>
    updateRow: (row: ExtractTableRow<TSchema>) => void
    updateRows: (rows: ExtractTableRow<TSchema>[]) => void
  }
  layout: {
    state: ComputedRef<{ active: TableLayout; available: TableLayout[] }>
    set: (layout: TableLayout) => void
  }
  /**
   * Summary rows, the compact presentation of the table layout. With no `table.summary` in the
   * schema, or where it is not enabled, `state.available` is `false` and `set` has no effect.
   */
  summary: {
    state: ComputedRef<{ active: boolean; available: boolean }>
    /** Shows the summary rows (`true`) or the full table (`false`), and remembers the choice. */
    set: (active: boolean) => void
  }
  board: TableBoardApi<ExtractTableRow<TSchema>>
  filters: {
    state: ComputedRef<TableFilterState>
    search: WritableComputedRef<string>
    /** Filters the layout on screen shows whose value differs from their configured default. */
    activeCount: ComputedRef<number>
    /** Puts the filters the layout on screen shows back to their defaults. */
    clear: () => void
    remove: (key: string) => void
    replace: (rules: TableFilterState['ui']) => void
  }
  pagination: TablePaginationApi<TSchema>
  sorting: {
    state: ComputedRef<{
      key?: string
      dir?: TableSortingDirection
      active: boolean
    }>
    sortKeys: ComputedRef<string[]>
    set: (sorting: TableSortingRule | null) => void
    setKey: (key?: string) => void
    setDirection: (direction: TableSortingDirection) => void
    clear: () => void
    toggle: (key: string) => void
  }
  selection: {
    state: ComputedRef<{
      selectedKeys: string[]
      selectedCount: number
      allSelected: boolean
      partiallySelected: boolean
    }>
    clear: () => void
    selectAll: () => void
    selectRows: (rowIds: string[]) => void
    unselectRows: (rowIds: string[]) => void
    toggle: (options: { rowId: string; selected?: boolean; shiftKey?: boolean }) => void
    isSelected: (rowId: string) => boolean
  }
  /**
   * Open and close tree rows. With no `table.tree` in the schema, `state.enabled` is `false` and
   * nothing here has an effect.
   */
  expansion: TableExpansionApi
  reset: {
    query: () => void
    all: () => void
  }
  refresh: ReturnType<ReturnType<typeof useTableData>['refreshData']>
  updateRow: (row: ExtractTableRow<TSchema>) => void
  updateRows: (rows: ExtractTableRow<TSchema>[]) => void
}
