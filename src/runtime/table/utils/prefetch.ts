import type { InfiniteData } from '@tanstack/vue-query'

import type { QueryPrefetchRuntimeRoute } from '#ui-tools/query-prefetch/types/page'
import type { QueryPrefetchOption, QueryPrefetchQueries } from '#ui-tools/query-prefetch/types/plan'
import { defineQueryPrefetchPlan } from '#ui-tools/query-prefetch/utils/plan'

import {
  isArray,
  isBoolean,
  isFunction,
  isNumber,
  isObject,
  isNullish,
  isString,
} from '../../shared/utils/predicate'
import { TABLE_LAYOUT_KEYS } from '../constants/layouts'
import { QUERY_DEFAULTS } from '../constants/query-state'
import type {
  GenericObject,
  TableFilterFacetConfig,
  TableFilterState,
  TableLayout,
  TablePaginationState,
  TableCursorPageResult,
  TableOffsetPageResult,
  TableQueryDefinition,
  TableSchemaView,
  TableSourceExecutionResult,
  TableSourceRequestContext,
  TableSortingRule,
  TableUiFilterDefinition,
} from '../types'
import {
  resolveTableBoardColumns,
  splitTableBoardFilters,
  tableBoardColumnKey,
} from './board/columns'
import { createTableBoardColumnQuery, createTableBoardRequest } from './board/request'
import { createTableCursorQueryKey } from './cursor-query'
import {
  hasPerFilterFacetQuery,
  resolveTableFacetMode,
  resolveTableGlobalFacetDescriptors,
} from './facets'
import {
  applyTableLayoutFilters,
  resolveAppliedTableFilters,
  resolveOfferedTableFilters,
} from './filters/layouts'
import {
  createTableFilterValueCodec,
  getDefaultPageSize,
  getDefaultSort,
  getPaginationCountMode,
  getPaginationMode,
  normalizeFilterDefinition,
  parseTableFilterQueryState,
  resolveFilterDefaultOperator,
  resolveFilterSupportedOperators,
} from './query-state'
import { createResolvedFilterState } from './resolved-filters'
import { toTableRemoteSourceRequest } from './source-request'

type TablePrefetchContext = import('../../shared/types/utils').GenericObject
type TablePrefetchSourceResult =
  | GenericObject[]
  | TableSourceExecutionResult
  | TableOffsetPageResult
  | TableCursorPageResult
interface QueryWithDefaults {
  staleTime?: number
  refetchOnWindowFocus?: boolean
}
type RemoteFacetResolver = Exclude<
  NonNullable<Extract<TableSchemaView['source'], { mode: 'remote' }>['facets']>,
  true
>
type OptionQueryResolver = NonNullable<
  NonNullable<Extract<TableUiFilterDefinition, { kind: 'option' }>['source']>['query']
>

/**
 * Builds the staged TanStack Query plan required to render a table route.
 *
 * Context queries run first. The source, global facets, and remote filter-option
 * queries then receive that context and the destination route's table state.
 * Page-context queries run last with the prefetched source rows.
 * A board asks for the first page of each of its open columns instead of one page of rows.
 *
 * @example
 * ```ts
 * defineQueryPrefetch('users', ({ route }) =>
 *   prefetchTable({ route, schema: usersTableSchema() }),
 * )
 * ```
 */
export function prefetchTable<const TSchema extends { source: object }>(params: {
  route: Pick<QueryPrefetchRuntimeRoute, 'query'>
  schema: TSchema
}) {
  if (!isTableSchemaView(params.schema)) {
    throw new Error('Invalid table schema: expected a source query definition')
  }

  const { schema } = params
  const contextQueries = resolveContextQueries(schema)

  return defineQueryPrefetchPlan()
    .stage(contextQueries)
    .stage((stageContext) => {
      const context = resolveContextData(schema, stageContext)
      const request = resolvePrefetchRequest({
        context,
        route: params.route,
        schema,
      })

      return resolveTableQueries({
        board: resolveBoardQueries({ context, route: params.route, schema }),
        request,
        layout: resolveLayout(params.route, schema),
        rules: resolveFilterState(params.route, schema).ui,
        schema,
      })
    })
    .stage((stageContext) => {
      const rows = Object.entries(stageContext)
        .filter(([key]) => key === 'source' || key.startsWith(BOARD_COLUMN_PREFIX))
        .flatMap(([, result]) => resolvePrefetchedRows(result))
      const context = resolveContextData(schema, stageContext)

      return Object.fromEntries(
        (schema.pageContext ?? [])
          .filter((item) => item.condition?.() ?? true)
          .map((item) => [
            item.key,
            withQueryDefaults(item.query({ context, rows }), QUERY_DEFAULTS.staleTime.context),
          ]),
      )
    })
}

const BOARD_COLUMN_PREFIX = 'board-column:'

/** First page of every column a remote board opens with, or `null` in the other layouts. */
function resolveBoardQueries(options: {
  schema: TableSchemaView
  route: Pick<QueryPrefetchRuntimeRoute, 'query'>
  context: TablePrefetchContext
}): (readonly [string, QueryPrefetchOption])[] | null {
  const { context, route, schema } = options
  if (schema.source.mode !== 'remote' || resolveLayout(route, schema) !== 'board') return null

  const filters = splitTableBoardFilters({
    context,
    filters: resolveFilterState(route, schema),
    schema,
  })
  const request = createTableBoardRequest({
    context,
    filters: filters.source,
    schema,
    sorting: resolveSorting(route, schema, 'board')[0] ?? null,
  })
  return resolveTableBoardColumns({ context, schema })
    .filter((column) => !column.collapsed && filters.showsColumn(column.value))
    .map((column) => {
      const definition = createTableBoardColumnQuery({
        context,
        request,
        schema,
        value: column.value,
      })
      return [
        `${BOARD_COLUMN_PREFIX}${tableBoardColumnKey(column.value)}`,
        withQueryDefaults(
          {
            queryFn: async (queryContext) => ({
              pageParams: [null],
              pages: [
                await definition.queryFn({
                  ...queryContext,
                  direction: 'forward',
                  pageParam: null,
                }),
              ],
            }),
            queryKey: definition.queryKey,
          } satisfies TableQueryDefinition<InfiniteData<TablePrefetchSourceResult, string | null>>,
          QUERY_DEFAULTS.staleTime.data,
        ),
      ] as const
    })
}

function isTableSchemaView<TValue>(value: TValue): value is TValue & TableSchemaView {
  if (!isObject(value) || !('source' in value)) {
    return false
  }

  return isObject(value.source) && isFunction(value.source.query)
}

function resolveContextQueries(schema: TableSchemaView): QueryPrefetchQueries {
  // SAFETY: every entry key comes from the schema's declared context items and values are query results.
  return Object.fromEntries(
    (schema.context ?? [])
      .filter((item) => item.condition?.() ?? true)
      .map((item) => [item.key, withQueryDefaults(item.query(), QUERY_DEFAULTS.staleTime.context)]),
  )
}

function resolveContextData(
  schema: TableSchemaView,
  stageContext: Readonly<TablePrefetchContext>,
): TablePrefetchContext {
  // SAFETY: each key is declared by schema.context and values come from the staged query context.
  return Object.fromEntries(
    (schema.context ?? []).map((item) => [item.key, stageContext[item.key]]),
  ) as TablePrefetchContext
}

function resolveTableQueries(options: {
  /** A board's column queries, which take the place of the table's own. */
  board: (readonly [string, QueryPrefetchOption])[] | null
  layout: TableLayout
  schema: TableSchemaView
  request: TableSourceRequestContext<GenericObject, TablePrefetchContext, string>
  /** Committed UI filter rules of the destination route, defaults included. */
  rules: TableFilterState<string>['ui']
}): QueryPrefetchQueries {
  const entries: (readonly [string, QueryPrefetchOption])[] = options.board ?? [
    [
      'source',
      withQueryDefaults(resolveSourcePrefetchQuery(options), QUERY_DEFAULTS.staleTime.data),
    ],
  ]
  const definitions = resolveOfferedTableFilters(options)
  const globalFacets = resolveTableGlobalFacetDescriptors(resolveAppliedTableFilters(options))
  const remoteFacets = options.schema.source.mode === 'remote' ? options.schema.source.facets : null

  if (isRemoteFacetResolver(remoteFacets) && globalFacets.length) {
    entries.push([
      'facets',
      withQueryDefaults(
        remoteFacets({
          context: options.request.context,
          facets: globalFacets,
          filters: options.request.filters,
          search: options.request.search,
        }),
        QUERY_DEFAULTS.staleTime.filterOptions,
      ),
    ])
  }

  for (const definition of definitions) {
    // Options of values restored from the URL, so tags render labels on first paint.
    const selectedOptions = resolveRemoteSelectedQuery(definition, options.rules)
    if (selectedOptions) {
      entries.push([
        `filter-selected-options:${definition.key}`,
        withQueryDefaults(selectedOptions, QUERY_DEFAULTS.staleTime.filterOptions),
      ])
    }

    if (definition.kind === 'option' && isOptionQueryResolver(definition.source?.query)) {
      entries.push([
        `filter-options:${definition.key}`,
        withQueryDefaults(
          definition.source.query({ cursor: undefined, limit: undefined, search: undefined }),
          QUERY_DEFAULTS.staleTime.filterOptions,
        ),
      ])
    }

    const facet =
      definition.kind === 'option' || definition.kind === 'boolean'
        ? definition.source?.facet
        : undefined
    if (!hasPerFilterFacetQuery(facet)) {
      continue
    }

    entries.push([
      `filter-facets:${definition.key}`,
      withQueryDefaults(
        facet.query({
          facets: [
            {
              cursor: undefined,
              key: definition.key,
              limit: resolveFacetLimit(facet),
              mode: resolveTableFacetMode(facet),
            },
          ],
          table: {
            context: options.request.context,
            filters: options.request.filters,
            search: options.request.search,
          },
        }),
        QUERY_DEFAULTS.staleTime.filterOptions,
      ),
    ])
  }

  return Object.fromEntries(entries)
}

/** `resolveSelected` query of a remote option filter for its committed values, as the table issues it. */
function resolveRemoteSelectedQuery(
  definition: TableUiFilterDefinition,
  rules: TableFilterState<string>['ui'],
) {
  const resolve =
    definition.kind === 'option' ? definition.source?.remote?.resolveSelected : undefined
  if (!resolve) return
  const rule = rules.find((entry) => entry.key === definition.key)
  const values = (
    Array.isArray(rule?.value) ? rule.value : isNullish(rule?.value) ? [] : [rule.value]
  ).filter(
    (value): value is string | number | boolean =>
      isString(value) || isNumber(value) || isBoolean(value),
  )
  return values.length ? resolve({ values }) : undefined
}

function resolveSourcePrefetchQuery(options: {
  schema: TableSchemaView
  request: TableSourceRequestContext<GenericObject, TablePrefetchContext, string>
}) {
  const definition =
    options.schema.source.mode === 'remote'
      ? options.schema.source.query(
          toTableRemoteSourceRequest(options.request),
          options.request.context,
        )
      : options.schema.source.query(options.request)
  if (options.request.pagination.mode !== 'cursor' || !definition.queryFn) return definition

  const queryFn = definition.queryFn
  return {
    ...definition,
    queryFn: async (queryContext) => ({
      pageParams: [null],
      pages: [
        await queryFn({
          ...queryContext,
          direction: 'forward',
          pageParam: null,
        }),
      ],
    }),
    queryKey: createTableCursorQueryKey(definition.queryKey, 0),
  } satisfies import('../types').TableQueryDefinition<
    InfiniteData<TablePrefetchSourceResult, string | null>
  >
}

function resolvePrefetchRequest(options: {
  route: Pick<QueryPrefetchRuntimeRoute, 'query'>
  schema: TableSchemaView
  context: TablePrefetchContext
}): TableSourceRequestContext<GenericObject, TablePrefetchContext, string> {
  const layout = resolveLayout(options.route, options.schema)
  const filters = resolveFilterState(options.route, options.schema)
  const globalFacets = resolveTableGlobalFacetDescriptors(
    resolveAppliedTableFilters({ layout, schema: options.schema }),
  )

  return {
    context: options.context,
    facets:
      options.schema.source.mode === 'remote' &&
      options.schema.source.facets === true &&
      globalFacets.length
        ? globalFacets
        : undefined,
    filters: createResolvedFilterState({
      context: options.context,
      definitions: options.schema.filters?.ui ?? [],
      filters,
      staticFilters: options.schema.filters?.static,
    }),
    pagination: resolvePagination(options.route, options.schema, layout),
    search: {
      fields: options.schema.filters?.search?.fields ?? [],
      value: filters.search,
    },
    sorting: resolveSorting(options.route, options.schema, layout),
  }
}

function resolveLayout(
  route: Pick<QueryPrefetchRuntimeRoute, 'query'>,
  schema: TableSchemaView,
): TableLayout {
  const value = queryValue(route, 'l')
  const layout = TABLE_LAYOUT_KEYS.find((key) => key === value && schema[key])
  if (layout) return layout
  const rest = schema.defaultLayout ?? 'table'
  return schema[rest] ? rest : (TABLE_LAYOUT_KEYS.find((key) => schema[key]) ?? rest)
}

function resolvePagination(
  route: Pick<QueryPrefetchRuntimeRoute, 'query'>,
  schema: TableSchemaView,
  layout: TableLayout,
): TablePaginationState {
  const mode = getPaginationMode(schema)
  if (mode === 'none') {
    return { mode: 'none' }
  }

  const defaultPageSize = getDefaultPageSize({ layout, schema })
  const pageSize = positiveInteger(queryValue(route, 'p.size')) ?? defaultPageSize
  if (mode === 'cursor') {
    return {
      count: getPaginationCountMode(schema),
      cursor: null,
      mode: 'cursor',
      pageSize,
    }
  }

  return {
    count: getPaginationCountMode(schema),
    mode: 'offset',
    pageIndex: positiveInteger(queryValue(route, 'p.page')) ?? 1,
    pageSize,
  }
}

function resolveSorting(
  route: Pick<QueryPrefetchRuntimeRoute, 'query'>,
  schema: TableSchemaView,
  layout: TableLayout,
): TableSortingRule<string>[] {
  const defaultSort = getDefaultSort({ layout, schema })
  const key = queryValue(route, 's.key') ?? defaultSort?.key
  if (!key) {
    return []
  }

  const direction = queryValue(route, 's.dir')
  return [{ dir: direction === 'desc' ? 'desc' : (defaultSort?.dir ?? 'asc'), key }]
}

function resolveFilterState(
  route: Pick<QueryPrefetchRuntimeRoute, 'query'>,
  schema: TableSchemaView,
): TableFilterState<string> {
  const definitions = schema.filters?.ui ?? []
  const entries = new Map<string, unknown>()

  for (const filter of definitions) {
    const definition = normalizeFilterDefinition(filter)
    const defaultOperator = resolveFilterDefaultOperator(definition)
    for (const operator of resolveFilterSupportedOperators(definition)) {
      const urlKey = operator === defaultOperator ? definition.key : `${definition.key}~${operator}`
      const raw = queryValue(route, `f.ui.${urlKey}`)
      if (isNullish(raw) || raw === '') {
        continue
      }
      entries.set(urlKey, createTableFilterValueCodec(definition).parse(raw))
    }
  }

  return applyTableLayoutFilters({
    filters: {
      search: queryValue(route, 'f.search') ?? '',
      ui: parseTableFilterQueryState({ definitions, entries }),
    },
    layout: resolveLayout(route, schema),
    schema,
  })
}

function queryValue(route: Pick<QueryPrefetchRuntimeRoute, 'query'>, key: string) {
  const value = route.query[key]
  const resolved = isArray(value) ? value[0] : value
  return isString(resolved) ? resolved : undefined
}

function positiveInteger(value: string | undefined) {
  if (!value) {
    return
  }
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined
}

function withQueryDefaults<TQuery extends QueryPrefetchOption>(
  query: TQuery,
  staleTime: number,
): TQuery & Required<QueryWithDefaults> {
  return {
    ...query,
    refetchOnWindowFocus:
      isQueryWithDefaults(query) && isBoolean(query.refetchOnWindowFocus)
        ? query.refetchOnWindowFocus
        : QUERY_DEFAULTS.refetchOnWindowFocus,
    staleTime:
      isQueryWithDefaults(query) && isNumber(query.staleTime) ? query.staleTime : staleTime,
  }
}

function isQueryWithDefaults(
  value: QueryPrefetchOption,
): value is QueryPrefetchOption & QueryWithDefaults {
  return isObject(value)
}

function isRemoteFacetResolver(
  value: RemoteFacetResolver | true | null | undefined,
): value is RemoteFacetResolver {
  return isFunction(value)
}

function isOptionQueryResolver(
  value: OptionQueryResolver | undefined,
): value is OptionQueryResolver {
  return isFunction(value)
}

function resolveFacetLimit(facet: TableFilterFacetConfig) {
  return facet.limit
}

function resolvePrefetchedRows<TValue>(value: TValue): GenericObject[] {
  if (isArray(value)) {
    return value.filter(isGenericObject)
  }
  if (!isObject(value)) {
    return []
  }

  const pages = 'pages' in value ? value.pages : undefined
  if (isArray(pages)) return pages.flatMap((page) => resolvePrefetchedRows(page))

  const rows = 'rows' in value ? value.rows : undefined
  return isArray(rows) ? rows.filter(isGenericObject) : []
}

function isGenericObject<TValue>(value: TValue): value is TValue & GenericObject {
  return isObject(value)
}
