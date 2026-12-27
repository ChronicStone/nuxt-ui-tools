import type {
  GenericObject,
  TableCursorPageResult,
  TableOffsetPageResult,
  TableQueryDefinition,
  TableRemoteSourceRequest,
  TableRuntimeRecord,
  TableSchemaView,
  TableSourceExecutionResult,
  TableSourceRequestContext,
} from '../types'

/** Everything a table source may answer with. */
export type TableRuntimeSourceResult =
  | GenericObject[]
  | TableSourceExecutionResult
  | TableOffsetPageResult
  | TableCursorPageResult

export function toTableRemoteSourceRequest<TRow extends GenericObject>(
  request: TableSourceRequestContext<TRow>,
): TableRemoteSourceRequest<TRow> {
  return {
    facets: request.facets,
    filters: request.filters.children.length > 0 ? [request.filters] : [],
    pagination: request.pagination.mode === 'none' ? undefined : request.pagination,
    search: request.search,
    sorting: request.sorting,
  }
}

/** The query a source answers a request with; `request.context` is what its second argument gets. */
export function resolveTableSourceDefinition(options: {
  source: TableSchemaView['source']
  request: TableSourceRequestContext
  /** The request in the remote protocol, when the caller already has it. */
  sourceRequest?: TableRemoteSourceRequest
  context: TableRuntimeRecord
}): TableQueryDefinition<TableRuntimeSourceResult> {
  return options.source.mode === 'remote'
    ? options.source.query(
        options.sourceRequest ?? toTableRemoteSourceRequest(options.request),
        options.context,
      )
    : options.source.query({ ...options.request, context: options.context })
}
