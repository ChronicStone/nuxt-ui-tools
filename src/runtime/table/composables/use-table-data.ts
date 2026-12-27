import {
  keepPreviousData,
  useInfiniteQuery,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/vue-query'
import type { InfiniteData, QueryKey } from '@tanstack/vue-query'
import { computed, nextTick, readonly, ref, shallowRef, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'

import { isFunction } from '../../shared/utils/predicate'
import { QUERY_DEFAULTS } from '../constants/query-state'
import type {
  GenericObject,
  TableExternalState,
  TableFacetExecutionResult,
  TableFacetsContext,
  TableFacetResult,
  TableFacetRequestDescriptor,
  TableFilterState,
  TableGlobalFacetDescriptor,
  TableInfiniteQueryDefinition,
  TableQueryDefinition,
  TableRemoteFacetSource,
  TableRemoteSourceRequest,
  TableSchemaView,
  TableSourceRequestContext,
  TableRefreshResult,
  TableRuntimeRecord,
} from '../types'
import {
  createTableCursorQueryKey,
  executeClientFacets,
  filterClientRows,
  flattenTableCursorPages,
  resolveTableGlobalFacetDescriptors,
  isTableCursorPageResult,
  exactTableCountState,
  extractEmbeddedFacets,
  normalizeExternalState,
  paginateClientRows,
  resolveAppliedTableFilters,
  resolveTableRowId,
  resolveTableSourceDefinition,
  sortClientRows,
  toTableRemoteSourceRequest,
} from '../utils'
import type { TableRuntimeSourceResult } from '../utils'
import { useTableBoard } from './use-table-board'
import type { UseTableBoardReturn } from './use-table-board'
import type { useTableLayout } from './use-table-layout'
import type { UseTableStartupReturn } from './use-table-startup'
import type { useTableState } from './use-table-state'

export interface UseTableDataParams {
  schema: ComputedRef<TableSchemaView>
  layout: ReturnType<typeof useTableLayout>
  state: ReturnType<typeof useTableState>
  startup: UseTableStartupReturn
}

export interface UseTableDataReturn {
  /** The board layout's columns and moves; idle in the other layouts. */
  board: UseTableBoardReturn
  context: ReturnType<typeof useQueries>
  contextData: ComputedRef<TableRuntimeRecord>
  pageContext: ReturnType<typeof useQueries>
  pageContextData: ComputedRef<TableRuntimeRecord>
  facetsBaseContext: ComputedRef<{
    filters: TableSourceRequestContext['filters']
    search: TableSourceRequestContext['search']
    context: TableRuntimeRecord
  }>
  requestContext: ComputedRef<TableSourceRequestContext>
  sourceRequest: ComputedRef<TableRemoteSourceRequest>
  searchParams: ComputedRef<TableSourceRequestContext>
  query: ReturnType<typeof useQuery>
  infiniteQuery: ReturnType<typeof useInfiniteQuery>
  rawData: ComputedRef<TableExternalState>
  data: ComputedRef<TableExternalState>
  sourceData: ComputedRef<unknown>
  allRows: ComputedRef<GenericObject[] | undefined>
  filteredRows: ComputedRef<GenericObject[] | undefined>
  selectableRows: ComputedRef<GenericObject[]>
  facets: ComputedRef<TableFacetExecutionResult<string>>
  error: ComputedRef<unknown>
  status: ComputedRef<{
    initialized: boolean
    phase: 'booting' | 'scheduled' | 'active'
    isBooting: boolean
    isPending: boolean
    isFetching: boolean
    isRefreshing: boolean
    isRevalidating: boolean
    /** Rows of the previous request stay on screen while a new page, sort, filter or search loads. */
    isReplacing: boolean
    isContextPending: boolean
    isContextFetching: boolean
    isDataPending: boolean
    isDataFetching: boolean
    isPageContextPending: boolean
    isPageContextFetching: boolean
  }>
  refreshContext: () => Promise<TableRefreshResult[]>
  refreshData: () => (
    ...args: Parameters<ReturnType<typeof useQuery>['refetch']>
  ) => Promise<TableRefreshResult>
  /** Counts refresh requests, including ones issued while a request is already running. */
  refreshes: Readonly<Ref<number>>
  refreshPageContext: () => Promise<TableRefreshResult[]>
  updateRows: (rows: GenericObject[]) => void
}

interface CombinedQueryResult {
  key?: string
  data?: unknown
  error?: unknown
  isPending?: boolean
  isFetching?: boolean
  isSuccess?: boolean
  isRefetching?: boolean
  refetch: () => Promise<TableRefreshResult>
}

export function useTableData(params: UseTableDataParams): UseTableDataReturn {
  const contextItems = computed(() =>
    (params.schema.value.context ?? []).filter((item) => item?.condition?.() ?? true),
  )

  const context = useQueries({
    combine: (results) =>
      results.map((result, index) => ({
        key: contextItems.value[index]?.key,
        ...result,
      })),
    queries: () =>
      contextItems.value.map((item) =>
        withEnabled(item.query(), params.startup.isActive.value, {
          refetchOnWindowFocus: QUERY_DEFAULTS.refetchOnWindowFocus,
          staleTime: QUERY_DEFAULTS.staleTime.context,
        }),
      ),
  })

  // SAFETY: the `combine` callback above adds the optional key while preserving TanStack result fields.
  const contextResults = computed(() => context.value as CombinedQueryResult[])

  const contextData = computed(() =>
    contextResults.value.reduce<TableRuntimeRecord>((acc, item) => {
      if (!item.key) {
        return acc
      }

      return { ...acc, [item.key]: item.data }
    }, {}),
  )

  const isContextPending = computed(() =>
    contextResults.value.some((item) => Boolean(item.isPending)),
  )

  const isContextFetching = computed(() =>
    contextResults.value.some((item) => Boolean(item.isFetching)),
  )

  const isContextReady = computed(
    () =>
      !contextItems.value.length || contextResults.value.every((item) => Boolean(item.isSuccess)),
  )

  const requestPagination = computed(() => params.state.queryState.pagination.value)
  const requestSorting = computed(() =>
    params.state.queryState.sorting.value ? [params.state.queryState.sorting.value] : [],
  )
  const requestFilters = computed(() => params.state.resolvedFilterState.value)
  const rowFilters = computed(() => params.state.rowFilterState.value)
  const requestSearch = computed(() => ({
    fields: params.schema.value.filters?.search?.fields ?? [],
    value: params.state.queryState.filters.value.search,
  }))
  const facetsBaseContext = computed<UseTableDataReturn['facetsBaseContext']['value']>(() => ({
    context: contextData.value,
    filters: requestFilters.value,
    search: requestSearch.value,
  }))
  const globalFacetDescriptors = computed<TableGlobalFacetDescriptor<string>[]>(() =>
    resolveTableGlobalFacetDescriptors(
      resolveAppliedTableFilters({
        layout: params.layout.activeLayout.value,
        schema: params.schema.value,
      }),
    ),
  )
  const remoteSource = computed(() =>
    params.schema.value.source.mode === 'remote' ? params.schema.value.source : null,
  )
  const hasRemoteFacetQuery = computed(() => isRemoteFacetQuery(remoteSource.value?.facets))
  const usesEmbeddedRemoteFacets = computed(() => remoteSource.value?.facets === true)
  const facetsContextKey = computed(() => JSON.stringify(facetsBaseContext.value))
  const lastResolvedEmbeddedFacetsKey = shallowRef<string | null>(null)
  const facetsCarrierKey = shallowRef<string | null>(null)
  const dataRequestKey = computed(() =>
    JSON.stringify({
      ...facetsBaseContext.value,
      pagination: requestPagination.value,
      sorting: requestSorting.value,
    }),
  )
  const requestsEmbeddedFacets = computed(
    () =>
      usesEmbeddedRemoteFacets.value &&
      globalFacetDescriptors.value.length > 0 &&
      (facetsContextKey.value !== lastResolvedEmbeddedFacetsKey.value ||
        dataRequestKey.value === facetsCarrierKey.value),
  )
  const requestContext = computed<TableSourceRequestContext>(() => ({
    context: contextData.value,
    facets: requestsEmbeddedFacets.value ? globalFacetDescriptors.value : undefined,
    filters: requestFilters.value,
    pagination: requestPagination.value,
    search: requestSearch.value,
    sorting: requestSorting.value,
  }))
  const sourceRequest = computed(() => toTableRemoteSourceRequest(requestContext.value))

  /**
   * A remote board loads each column on its own, so the table's query rests meanwhile. It only runs
   * to bring facets a source sends along with its rows, and then asks for a single one.
   */
  const isRemoteBoard = computed(
    () =>
      remoteSource.value !== null &&
      Boolean(params.schema.value.board) &&
      params.layout.activeLayout.value === 'board',
  )
  const isMainQueryIdle = computed(
    () =>
      isRemoteBoard.value &&
      !(usesEmbeddedRemoteFacets.value && globalFacetDescriptors.value.length > 0),
  )
  const mainRequest = computed<TableSourceRequestContext>(() => {
    const { pagination } = requestContext.value
    if (!isRemoteBoard.value || pagination.mode === 'none') return requestContext.value
    return {
      ...requestContext.value,
      pagination:
        pagination.mode === 'offset'
          ? { ...pagination, pageIndex: 1, pageSize: 1 }
          : { ...pagination, pageSize: 1 },
    }
  })

  const searchParams = requestContext

  const dataStaleTime = computed(() => QUERY_DEFAULTS.staleTime.data)
  const isCursorPagination = computed(() => requestPagination.value.mode === 'cursor')
  const sourceDefinition = computed(() =>
    resolveTableSourceDefinition({
      context: contextData.value,
      request: mainRequest.value,
      source: params.schema.value.source,
    }),
  )
  const cachedSourceKey = isCursorPagination.value
    ? createTableCursorQueryKey(
        sourceDefinition.value.queryKey,
        params.state.queryState.paginationRevision.value,
      )
    : sourceDefinition.value.queryKey

  if (
    !isRemoteBoard.value &&
    isQueryDefinitionEnabled(sourceDefinition.value) &&
    useQueryClient().getQueryData(cachedSourceKey) !== undefined
  ) {
    params.startup.start()
  }

  const query = useQuery<TableRuntimeSourceResult, Error, TableRuntimeSourceResult, QueryKey>(
    computed(() => {
      if (isCursorPagination.value) {
        return disabledQueryDefinition('cursor')
      }

      return withEnabled(
        sourceDefinition.value,
        params.startup.isActive.value && isContextReady.value && !isMainQueryIdle.value,
        {
          placeholderData: keepPreviousData,
          refetchOnWindowFocus: QUERY_DEFAULTS.refetchOnWindowFocus,
          staleTime: dataStaleTime.value,
        },
      )
    }),
  )
  const infiniteQuery = useInfiniteQuery<
    TableRuntimeSourceResult,
    Error,
    InfiniteData<TableRuntimeSourceResult, string | null>,
    QueryKey,
    string | null
  >(
    computed(() => {
      if (!isCursorPagination.value) {
        return disabledInfiniteQueryDefinition()
      }

      return withInfiniteEnabled(
        createCursorQueryDefinition({
          context: contextData.value,
          request: mainRequest.value,
          revision: params.state.queryState.paginationRevision.value,
          source: params.schema.value.source,
        }),
        params.startup.isActive.value && isContextReady.value && !isMainQueryIdle.value,
        {
          refetchOnWindowFocus: QUERY_DEFAULTS.refetchOnWindowFocus,
          staleTime: dataStaleTime.value,
        },
      )
    }),
  )
  const globalFacetsQuery = useQuery<TableFacetExecutionResult<string>>(
    computed(() => {
      const facetsSource = remoteSource.value?.facets

      if (
        !hasRemoteFacetQuery.value ||
        !isRemoteFacetQuery(facetsSource) ||
        !globalFacetDescriptors.value.length
      ) {
        return {
          enabled: false,
          queryFn: async (): Promise<TableFacetExecutionResult<string>> => ({ facets: [] }),
          queryKey: ['table-global-facets', 'disabled'],
        } satisfies TableQueryDefinition<TableFacetExecutionResult<string>> & {
          enabled: boolean
        }
      }

      const facetContext: Parameters<typeof facetsSource>[0] = {
        ...facetsBaseContext.value,
        facets: globalFacetDescriptors.value,
      }

      return withEnabled(
        facetsSource(facetContext),
        params.startup.isActive.value && isContextReady.value,
        {
          refetchOnWindowFocus: QUERY_DEFAULTS.refetchOnWindowFocus,
          staleTime: QUERY_DEFAULTS.staleTime.filterOptions,
        },
      )
    }),
  )

  const rawDataState = shallowRef<TableExternalState>({ ...exactTableCountState(0), rows: [] })
  const cursorRowOverrides = shallowRef<Map<string, GenericObject>>(new Map())
  const embeddedFacetsState = shallowRef<TableFacetResult<string>[]>([])

  const cursorRawData = computed<TableExternalState>(() => {
    const flattened = flattenTableCursorPages({
      pages: infiniteQuery.data.value?.pages ?? [],
      rowKey: params.schema.value.rowKey,
    })
    if (!cursorRowOverrides.value.size) {
      return flattened
    }

    return {
      ...flattened,
      rows: mergeRowsByKey({
        currentRows: flattened.rows,
        nextRows: [...cursorRowOverrides.value.values()],
        rowKey: params.schema.value.rowKey,
      }),
    }
  })
  const rawData = computed<TableExternalState>(() => {
    if (isRemoteBoard.value) return board.data.value
    return isCursorPagination.value ? cursorRawData.value : rawDataState.value
  })
  const sourceData = computed<unknown>(() =>
    isRemoteBoard.value
      ? undefined
      : isCursorPagination.value
        ? infiniteQuery.data.value?.pages.at(-1)
        : query.data.value,
  )
  const clientFilteredRows = computed(() => {
    if (!params.startup.isActive.value) {
      return []
    }
    if (params.schema.value.source.mode !== 'client') {
      return rawData.value.rows
    }

    return filterClientRows({
      filters: rowFilters.value,
      rows: rawData.value.rows,
      search: requestSearch.value,
    })
  })
  const clientSortedRows = computed(() => {
    if (!params.startup.isActive.value) {
      return []
    }
    if (params.schema.value.source.mode !== 'client') {
      return clientFilteredRows.value
    }

    return sortClientRows({
      rows: clientFilteredRows.value,
      sorting: requestSorting.value,
    })
  })
  function readClientRows(filters: TableFilterState) {
    if (!params.startup.isActive.value) return []
    return sortClientRows({
      rows: filterClientRows({
        filters: params.state.resolveRowFilters(filters),
        rows: rawData.value.rows,
        search: requestSearch.value,
      }),
      sorting: requestSorting.value,
    })
  }
  const data = computed<TableExternalState>(() => {
    if (!params.startup.isActive.value) return { ...exactTableCountState(0), rows: [] }
    if (board.active.value) return board.data.value
    if (params.schema.value.source.mode !== 'client') return rawData.value

    const page = paginateClientRows({
      pagination: requestPagination.value,
      rows: clientSortedRows.value,
    })
    return { ...exactTableCountState(page.rowCount), rows: page.rows }
  })
  const selectableRows = computed<GenericObject[]>(() =>
    params.startup.isActive.value
      ? params.schema.value.source.mode === 'client' && !board.active.value
        ? clientSortedRows.value
        : data.value.rows
      : [],
  )
  const allRows = computed<GenericObject[] | undefined>(() =>
    params.schema.value.source.mode === 'client' ? rawData.value.rows : undefined,
  )
  const filteredRows = computed<GenericObject[] | undefined>(() =>
    params.schema.value.source.mode === 'client' ? clientSortedRows.value : undefined,
  )
  const clientFacetDescriptors = computed<TableFacetRequestDescriptor<string>[]>(() =>
    globalFacetDescriptors.value.map((facet) => ({
      key: facet.key,
      limit: facet.limit,
      ...(facet.missing ? { missing: true } : {}),
      mode: facet.mode,
    })),
  )
  const facets = computed<TableFacetExecutionResult<string>>(() => {
    if (!params.startup.isActive.value) {
      return { facets: [] }
    }
    if (params.schema.value.source.mode === 'client') {
      return executeClientFacets({
        facets: clientFacetDescriptors.value,
        request: { ...requestContext.value, filters: rowFilters.value },
        rows: rawData.value.rows,
      })
    }

    if (hasRemoteFacetQuery.value) {
      return globalFacetsQuery.data.value ?? { facets: [] }
    }

    if (usesEmbeddedRemoteFacets.value) {
      return { facets: embeddedFacetsState.value }
    }

    return { facets: [] }
  })

  const board = useTableBoard({
    client: {
      isFetching: computed(() => query.isFetching.value),
      isPending: computed(() => query.isPending.value),
      readRows: readClientRows,
      refetch: () => query.refetch(),
      updatedAt: computed(() => query.dataUpdatedAt.value),
    },
    context: contextData,
    contextReady: isContextReady,
    facets: {
      refetch: refetchFacets,
      result: facets,
      updatedAt: computed(() => {
        if (hasRemoteFacetQuery.value) return globalFacetsQuery.dataUpdatedAt.value
        return isCursorPagination.value
          ? infiniteQuery.dataUpdatedAt.value
          : query.dataUpdatedAt.value
      }),
    },
    layout: params.layout,
    schema: params.schema,
    startup: params.startup,
    state: params.state,
  })

  /** The counts filters show, when the table itself asks for them. */
  async function refetchFacets() {
    if (!globalFacetDescriptors.value.length) return
    if (hasRemoteFacetQuery.value) await globalFacetsQuery.refetch()
    else if (usesEmbeddedRemoteFacets.value) {
      /* Once counted, facets are left out of the next pages: ask for them again, which is a new
         request that starts by itself. */
      const isAsking = requestsEmbeddedFacets.value
      lastResolvedEmbeddedFacetsKey.value = null
      await nextTick()
      const options = { cancelRefetch: isAsking }
      await (isCursorPagination.value ? infiniteQuery.refetch(options) : query.refetch(options))
    }
  }

  const pageContextItems = computed(() =>
    (params.schema.value.pageContext ?? []).filter((item) => item?.condition?.() ?? true),
  )
  /** The request that decides whether the list is loading, loaded or in error. */
  const activeQuery = computed(() => {
    if (isRemoteBoard.value) return board.status.value
    const source = isCursorPagination.value ? infiniteQuery : query
    return {
      error: source.error.value,
      isFetching: source.isFetching.value,
      isPending: source.isPending.value,
      isRefetching: source.isRefetching.value,
      isReplacing: !isCursorPagination.value && query.isPlaceholderData.value,
      isSuccess: source.isSuccess.value,
    }
  })
  const isActiveDataSuccess = computed(() => activeQuery.value.isSuccess)
  const isActiveDataFetching = computed(() => activeQuery.value.isFetching)
  const isActiveDataPending = computed(() => activeQuery.value.isPending)
  const isActiveDataRefetching = computed(() => activeQuery.value.isRefetching)
  const activeDataError = computed(() => activeQuery.value.error)

  const isPageContextEnabled = computed(
    () =>
      params.startup.isActive.value &&
      isContextReady.value &&
      isActiveDataSuccess.value &&
      !isActiveDataFetching.value,
  )

  const pageContext = useQueries({
    combine: (results) =>
      results.map((result, index) => ({
        key: pageContextItems.value[index]?.key,
        ...result,
      })),
    queries: () => {
      if (!isActiveDataSuccess.value) {
        return []
      }

      return pageContextItems.value.map((item) =>
        withEnabled(
          item.query({
            context: contextData.value,
            /* A move on the board changes no record worth asking about again. */
            rows: isRemoteBoard.value ? board.sourceRows.value : data.value.rows,
          }),
          isPageContextEnabled.value,
          {
            refetchOnWindowFocus: QUERY_DEFAULTS.refetchOnWindowFocus,
            staleTime: QUERY_DEFAULTS.staleTime.context,
          },
        ),
      )
    },
  })

  // SAFETY: the `combine` callback above adds the optional key while preserving TanStack result fields.
  const pageContextResults = computed(() => pageContext.value as CombinedQueryResult[])

  const pageContextData = computed(() =>
    pageContextResults.value.reduce<TableRuntimeRecord>((acc, item) => {
      if (!item.key) {
        return acc
      }

      return { ...acc, [item.key]: item.data }
    }, {}),
  )

  const isPageContextPending = computed(
    () =>
      isPageContextEnabled.value &&
      pageContextResults.value.some((item) => Boolean(item.isPending)),
  )

  const isPageContextFetching = computed(() =>
    pageContextResults.value.some((item) => Boolean(item.isFetching)),
  )

  const initialized = computed(
    () =>
      isActiveDataSuccess.value &&
      (!pageContextItems.value.length ||
        pageContextResults.value.every((item) => Boolean(item.isSuccess))),
  )

  const error = computed(() => {
    const contextError = contextResults.value.find((item) => item.error)?.error
    if (contextError) {
      return contextError
    }

    if (activeDataError.value) {
      return activeDataError.value
    }

    return pageContextResults.value.find((item) => item.error)?.error
  })

  const status = computed(() => {
    if (!params.startup.isActive.value) {
      return {
        initialized: false,
        isBooting: true,
        isContextFetching: false,
        isContextPending: false,
        isDataFetching: false,
        isDataPending: false,
        isFetching: false,
        isPageContextFetching: false,
        isPageContextPending: false,
        isPending: true,
        isRefreshing: false,
        isReplacing: false,
        isRevalidating: false,
        phase: params.startup.phase.value,
      }
    }

    const isDataPending = isActiveDataPending.value
    const isDataFetching = isActiveDataFetching.value
    const isRefreshing =
      context.value.some((item) => Boolean(item.isRefetching)) ||
      isActiveDataRefetching.value ||
      pageContextResults.value.some((item) => Boolean(item.isRefetching))

    return {
      initialized: initialized.value,
      isBooting: false,
      isContextFetching: isContextFetching.value,
      isContextPending: isContextPending.value,
      isDataFetching,
      isDataPending,
      isFetching: isContextFetching.value || isDataFetching || isPageContextFetching.value,
      isPageContextFetching: isPageContextFetching.value,
      isPageContextPending: isPageContextPending.value,
      isPending:
        isContextPending.value ||
        (!isActiveDataSuccess.value && isDataPending) ||
        (!initialized.value && isPageContextPending.value),
      isRefreshing,
      isReplacing: activeQuery.value.isReplacing && isDataFetching && rawData.value.rows.length > 0,
      isRevalidating: isActiveDataRefetching.value && rawData.value.rows.length > 0,
      phase: params.startup.phase.value,
    }
  })

  watch(
    () => query.data.value,
    (nextQueryData) => {
      if (nextQueryData === undefined && query.isError.value) {
        return
      }

      const normalized = normalizeExternalState(nextQueryData)
      if (!sameExternalState(rawDataState.value, normalized)) rawDataState.value = normalized

      /* Counts can change while the page does not: a board only asks for one row beside them. */
      const embeddedFacets = extractEmbeddedFacets(nextQueryData)
      if (!embeddedFacets) {
        return
      }

      embeddedFacetsState.value = embeddedFacets
      lastResolvedEmbeddedFacetsKey.value = facetsContextKey.value
      facetsCarrierKey.value = dataRequestKey.value
    },
    { immediate: true },
  )

  watch(
    () => infiniteQuery.data.value?.pages,
    (pages) => {
      if (!pages) {
        return
      }

      for (let index = pages.length - 1; index >= 0; index -= 1) {
        const embeddedFacets = extractEmbeddedFacets(pages[index])
        if (!embeddedFacets) {
          continue
        }

        embeddedFacetsState.value = embeddedFacets
        lastResolvedEmbeddedFacetsKey.value = facetsContextKey.value
        facetsCarrierKey.value = dataRequestKey.value
        return
      }
    },
    { immediate: true },
  )

  watch([requestContext, () => params.state.queryState.paginationRevision.value], () => {
    cursorRowOverrides.value = new Map()
  })

  async function refreshContext() {
    params.startup.start()
    return Promise.all(contextResults.value.map((item) => item.refetch()))
  }

  const refreshes = ref(0)

  function refreshData() {
    return (...args: Parameters<typeof query.refetch>) => {
      refreshes.value += 1
      params.startup.start()
      if (isRemoteBoard.value) return board.refresh()
      if (isCursorPagination.value) {
        cursorRowOverrides.value = new Map()
        return infiniteQuery.refetch(...args)
      }
      return query.refetch(...args)
    }
  }

  async function refreshPageContext() {
    params.startup.start()
    return Promise.all(pageContextResults.value.map((item) => item.refetch()))
  }

  function updateRows(rows: GenericObject[]) {
    if (!rows.length) {
      return
    }

    if (isRemoteBoard.value) {
      board.updateRows(rows)
      return
    }

    if (isCursorPagination.value) {
      const nextOverrides = new Map(cursorRowOverrides.value)
      for (const [index, row] of rows.entries()) {
        nextOverrides.set(
          resolveTableRowId({ index, row, rowKey: params.schema.value.rowKey }),
          row,
        )
      }
      cursorRowOverrides.value = nextOverrides
      return
    }

    const nextRawRows = mergeRowsByKey({
      currentRows: rawDataState.value.rows,
      nextRows: rows,
      rowKey: params.schema.value.rowKey,
    })

    if (sameRows(rawDataState.value.rows, nextRawRows)) {
      return
    }

    rawDataState.value = { ...rawDataState.value, rows: nextRawRows }
  }

  return {
    board,
    context,
    contextData,
    data,
    sourceData,
    allRows,
    filteredRows,
    error,
    facets,
    facetsBaseContext,
    infiniteQuery,
    pageContext,
    pageContextData,
    query,
    rawData,
    refreshContext,
    refreshData,
    refreshes: readonly(refreshes),
    refreshPageContext,
    requestContext,
    sourceRequest,
    searchParams,
    selectableRows,
    status,
    updateRows,
  }
}

function sameExternalState(left: TableExternalState, right: TableExternalState) {
  return (
    left.rowCount === right.rowCount &&
    left.count === right.count &&
    left.exact === right.exact &&
    left.hasNextPage === right.hasNextPage &&
    sameRows(left.rows, right.rows)
  )
}

function sameRows(left: unknown[], right: unknown[]) {
  if (left === right) {
    return true
  }
  if (left.length !== right.length) {
    return false
  }

  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      return false
    }
  }

  return true
}

function mergeRowsByKey(options: {
  currentRows: GenericObject[]
  nextRows: GenericObject[]
  rowKey: TableSchemaView['rowKey']
}) {
  const replacements = new Map(
    options.nextRows.map((row, index) => [
      resolveTableRowId({ index, row, rowKey: options.rowKey }),
      row,
    ]),
  )

  return options.currentRows.map((row, index) => {
    const nextRow = replacements.get(resolveTableRowId({ index, row, rowKey: options.rowKey }))
    return nextRow ?? row
  })
}

function withEnabled<TData = unknown>(
  query: TableQueryDefinition<TData> & { enabled?: boolean },
  enabled: boolean,
  defaults?: {
    staleTime?: number
    refetchOnWindowFocus?: boolean
    placeholderData?: typeof keepPreviousData
  },
): TableQueryDefinition<TData> & { enabled: boolean; placeholderData?: typeof keepPreviousData } {
  return {
    ...defaults,
    ...query,
    enabled: enabled && query.enabled !== false,
  }
}

function isRemoteFacetQuery<
  TRow extends GenericObject,
  TContext extends GenericObject,
  TKey extends string,
>(
  value: TableRemoteFacetSource<TRow, TContext, TKey> | undefined,
): value is (
  context: TableFacetsContext<TRow, TContext, TKey>,
) => TableQueryDefinition<TableFacetExecutionResult<TKey>> {
  return isFunction(value)
}

function createCursorQueryDefinition(options: {
  source: TableSchemaView['source']
  request: TableSourceRequestContext
  context: TableRuntimeRecord
  revision: number
}): TableInfiniteQueryDefinition<TableRuntimeSourceResult> {
  const firstPageDefinition = resolveTableSourceDefinition(options)
  const { pagination } = options.request
  if (pagination.mode !== 'cursor') {
    throw new Error('Cursor query definitions require cursor pagination.')
  }

  return {
    enabled: isQueryDefinitionEnabled(firstPageDefinition),
    meta: firstPageDefinition.meta,
    getNextPageParam(lastPage) {
      return isTableCursorPageResult(lastPage)
        ? (lastPage.pageInfo.nextCursor ?? undefined)
        : undefined
    },
    initialPageParam: null,
    async queryFn(queryContext) {
      const definition = resolveTableSourceDefinition({
        ...options,
        request: {
          ...options.request,
          pagination: {
            count: pagination.count,
            cursor: queryContext.pageParam,
            mode: 'cursor',
            pageSize: pagination.pageSize,
          },
        },
      })

      if (!definition.queryFn) {
        throw new Error('Cursor table sources must provide a queryFn.')
      }
      return definition.queryFn(queryContext)
    },
    queryKey: createTableCursorQueryKey(firstPageDefinition.queryKey, options.revision),
  }
}

function isQueryDefinitionEnabled(query: TableQueryDefinition<TableRuntimeSourceResult>) {
  if (!('enabled' in query)) {
    return true
  }
  return query.enabled !== false
}

function disabledQueryDefinition(reason: string) {
  return {
    enabled: false,
    queryFn: async () => [],
    queryKey: ['table-data-disabled', reason],
  } satisfies TableQueryDefinition<TableRuntimeSourceResult> & { enabled: false }
}

function disabledInfiniteQueryDefinition() {
  return {
    enabled: false,
    getNextPageParam: () => null,
    initialPageParam: null,
    queryFn: async () => [],
    queryKey: ['table-infinite-data-disabled'],
  } satisfies TableInfiniteQueryDefinition<TableRuntimeSourceResult> & { enabled: false }
}

function withInfiniteEnabled<TData = unknown>(
  query: TableInfiniteQueryDefinition<TData>,
  enabled: boolean,
  defaults?: { staleTime?: number; refetchOnWindowFocus?: boolean },
): TableInfiniteQueryDefinition<TData> & { enabled: boolean } {
  return {
    ...defaults,
    ...query,
    enabled: enabled && query.enabled !== false,
  }
}
