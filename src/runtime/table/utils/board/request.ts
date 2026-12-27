import type {
  TableBoardValue,
  TableFilterState,
  TableInfiniteQueryDefinition,
  TablePaginationState,
  TableRuntimeRecord,
  TableSchemaView,
  TableSortingRule,
  TableSourceRequestContext,
} from '../../types'
import { getPaginationMode } from '../query-state'
import { createResolvedFilterState } from '../resolved-filters'
import { resolveTableSourceDefinition } from '../source-request'
import type { TableRuntimeSourceResult } from '../source-request'
import { readTableSourcePage } from '../source-result'
import { tableBoardColumnKey, withTableBoardColumnFilter } from './columns'

/** Cards a column asks for at a time, unless `board.pageSize` says otherwise. */
export const TABLE_BOARD_PAGE_SIZE = 20

/** What every column of a board asks for: the table's request, before a column narrows it. */
export function createTableBoardRequest(options: {
  schema: TableSchemaView
  context: TableRuntimeRecord
  /** The reader's filters without the ones that pick columns, from `splitTableBoardFilters`. */
  filters: TableFilterState
  sorting: TableSortingRule | null
}): TableSourceRequestContext {
  const { filters } = options.schema
  return {
    context: options.context,
    filters: createResolvedFilterState({
      definitions: filters?.ui ?? [],
      filters: options.filters,
      staticFilters: filters?.static,
    }),
    pagination: { mode: 'none' },
    search: { fields: filters?.search?.fields ?? [], value: options.filters.search },
    sorting: options.sorting ? [options.sorting] : [],
  }
}

/**
 * One column's query: the table's own source, asked for one value of `groupBy` and paged on its
 * own. A backend that already serves the table serves the board without a change.
 */
export function createTableBoardColumnQuery(options: {
  schema: TableSchemaView
  /** The table's request, already without the filters that pick columns. */
  request: TableSourceRequestContext
  context: TableRuntimeRecord
  value: TableBoardValue
}): TableInfiniteQueryDefinition<TableRuntimeSourceResult> {
  const { request, schema } = options
  const filters = withTableBoardColumnFilter({
    filters: request.filters,
    groupBy: schema.board?.groupBy ?? '',
    value: options.value,
  })
  const definitionOf = (page: string | null) =>
    resolveTableSourceDefinition({
      context: options.context,
      request: {
        ...request,
        facets: undefined,
        filters,
        pagination: columnPagination(schema, page),
      },
      source: schema.source,
    })
  const first = definitionOf(null)

  return {
    enabled: !('enabled' in first) || first.enabled !== false,
    getNextPageParam: (lastPage, pages) => nextPageParam(schema, lastPage, pages),
    initialPageParam: null,
    meta: first.meta,
    async queryFn(context) {
      const { queryFn } = definitionOf(context.pageParam)
      if (!queryFn) throw new Error('Board columns need a source with a queryFn.')
      return queryFn(context)
    },
    queryKey: [...first.queryKey, { tableBoardColumn: tableBoardColumnKey(options.value) }],
  }
}

function columnPagination(schema: TableSchemaView, page: string | null): TablePaginationState {
  const mode = getPaginationMode(schema)
  if (mode === 'none') return { mode }
  const count = (schema.pagination || undefined)?.count ?? 'exact'
  const pageSize = schema.board?.pageSize ?? TABLE_BOARD_PAGE_SIZE
  return mode === 'cursor'
    ? { count, cursor: page, mode, pageSize }
    : { count, mode, pageIndex: Number(page ?? 1), pageSize }
}

/** The next cursor, or the next page number for offset sources; `null` once the column is loaded. */
function nextPageParam(
  schema: TableSchemaView,
  lastPage: TableRuntimeSourceResult,
  pages: TableRuntimeSourceResult[],
): string | null {
  const mode = getPaginationMode(schema)
  const page = readTableSourcePage(lastPage)
  if (mode === 'none' || !page.rows.length) return null
  if (mode === 'cursor') return page.nextCursor
  if (page.hasNextPage !== null) return page.hasNextPage ? String(pages.length + 1) : null
  const loaded = pages.reduce((sum, entry) => sum + readTableSourcePage(entry).rows.length, 0)
  return page.rowCount !== null && loaded < page.rowCount ? String(pages.length + 1) : null
}
