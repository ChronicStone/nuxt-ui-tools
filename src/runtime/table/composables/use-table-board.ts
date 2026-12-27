import { useInfiniteQuery, useQueryClient, keepPreviousData } from '@tanstack/vue-query'
import type { InfiniteData, QueryKey } from '@tanstack/vue-query'
import {
  computed,
  effectScope,
  getCurrentInstance,
  markRaw,
  onMounted,
  onScopeDispose,
  ref,
  shallowRef,
  watch,
} from 'vue'
import type { ComputedRef, EffectScope } from 'vue'

import { QUERY_DEFAULTS } from '../constants/query-state'
import type {
  GenericObject,
  TableBoardColumn,
  TableBoardColumnState,
  TableBoardValue,
  TableExternalState,
  TableFacetExecutionResult,
  TableFilterState,
  TableRefreshResult,
  TableRuntimeRecord,
  TableSchemaView,
} from '../types'
import {
  openTableBoardFilters,
  resolveTableBoardColumns,
  splitTableBoardFilters,
  tableBoardColumnKey,
  tableBoardKeyOfRow,
  tableBoardStorageKey,
} from '../utils/board/columns'
import { replayTableBoardMoves } from '../utils/board/moves'
import type { TableBoardMove } from '../utils/board/moves'
import { createTableBoardColumnQuery, createTableBoardRequest } from '../utils/board/request'
import { resolveTableGlobalFacetDescriptors } from '../utils/facets'
import { resolveOfferedTableFilters } from '../utils/filters/layouts'
import { parseStoredGroupKeys } from '../utils/groups'
import { resolveTableRowId } from '../utils/rows'
import type { TableRuntimeSourceResult } from '../utils/source-request'
import { readTableSourcePage } from '../utils/source-result'
import { useDataListBreakpoint } from './use-data-list-breakpoint'
import { useTableBoardMoves } from './use-table-board-moves'
import type { useTableLayout } from './use-table-layout'
import type { UseTableStartupReturn } from './use-table-startup'
import type { useTableState } from './use-table-state'

export interface UseTableBoardParams {
  schema: ComputedRef<TableSchemaView>
  layout: ReturnType<typeof useTableLayout>
  state: ReturnType<typeof useTableState>
  startup: UseTableStartupReturn
  context: ComputedRef<TableRuntimeRecord>
  contextReady: ComputedRef<boolean>
  /** A client source: the rows some filters leave, sorted, and the query that brought them. */
  client: {
    readRows: (filters: TableFilterState) => GenericObject[]
    isPending: ComputedRef<boolean>
    isFetching: ComputedRef<boolean>
    updatedAt: ComputedRef<number>
    refetch: () => Promise<unknown>
  }
  /** Facets of the filters, which count columns the board has not loaded. */
  facets: {
    result: ComputedRef<TableFacetExecutionResult<string>>
    updatedAt: ComputedRef<number>
    refetch: () => Promise<unknown>
  }
}

/** One column's query, kept in its own effect scope so columns can come and go. */
interface ColumnLoader {
  scope: EffectScope
  query: ReturnType<typeof useColumnQuery>
}

/**
 * Owns the board: its columns, the rows and counts of each, which are folded, and the moves.
 *
 * With a remote source every column runs its own query, so ten thousand records cost one page per
 * column. With a client source the rows are already here and are only dealt out.
 */
export function useTableBoard(params: UseTableBoardParams) {
  const queryClient = useQueryClient()
  const { isMobile } = useDataListBreakpoint()
  const board = computed(() => params.schema.value.board)
  const groupBy = computed(() => board.value?.groupBy ?? '')
  const active = computed(
    () => Boolean(board.value) && params.layout.activeLayout.value === 'board',
  )
  const isRemote = computed(() => params.schema.value.source.mode === 'remote')
  const ready = computed(
    () => active.value && params.startup.isActive.value && params.contextReady.value,
  )

  /* ── which columns ─────────────────────────────────────────── */
  const filters = computed(() =>
    splitTableBoardFilters({
      context: params.context.value,
      filters: params.state.appliedFilters.value,
      schema: params.schema.value,
    }),
  )
  /** The columns are the only control over which stages show: no filter on them is in the bar. */
  const replacesFilter = computed(
    () =>
      !resolveOfferedTableFilters({ layout: 'board', schema: params.schema.value }).some(
        (definition) => definition.key === groupBy.value,
      ),
  )
  /** Whether a filter reaches the source, so it hides cards rather than picking columns. */
  function hidesCards(filterKey: string) {
    return filters.value.source.ui.some((rule) => rule.key === filterKey)
  }

  type Definition = TableBoardColumn & Pick<TableBoardColumnState, 'filteredOut' | 'key'>
  /**
   * A column the filter leaves out stays within reach as a folded strip: opening it is how the
   * reader gets it back, and « Done » is where cards are headed even when the list only shows what
   * is left to do. It goes away on a read-only board whose bar shows the filter itself.
   */
  const definitions = computed<Definition[]>(() =>
    active.value && params.contextReady.value
      ? resolveTableBoardColumns({ context: params.context.value, schema: params.schema.value })
          .map((column) => ({
            ...column,
            filteredOut: !filters.value.showsColumn(column.value),
            key: tableBoardColumnKey(column.value),
          }))
          .filter(
            (column) => !column.filteredOut || replacesFilter.value || Boolean(board.value?.onMove),
          )
      : [],
  )

  /* ── folding ───────────────────────────────────────────────── */
  const toggled = ref<ReadonlySet<string>>(new Set<string>())
  /** Folded columns the reader has reached on a phone, where every column shows in full. */
  const visited = ref<ReadonlySet<string>>(new Set<string>())
  /** The one on a phone's screen. */
  const onScreen = ref<string | null>(null)

  function storage() {
    try {
      const persists = params.schema.value.persistence?.preferences !== false
      return typeof window === 'undefined' || !persists ? null : window.localStorage
    } catch {
      return null
    }
  }

  function restoreFolds() {
    const key = tableBoardStorageKey(params.schema.value.tableKey)
    toggled.value = new Set(parseStoredGroupKeys(storage()?.getItem(key) ?? null))
  }

  if (getCurrentInstance()) onMounted(restoreFolds)
  else restoreFolds()

  function isFolded(column: Definition) {
    return column.filteredOut || isFoldedByReader(column)
  }

  function isFoldedByReader(column: Definition) {
    return Boolean(column.collapsed) !== toggled.value.has(column.key)
  }

  function setCollapsed(key: string, collapsed: boolean) {
    const column = definitions.value.find((candidate) => candidate.key === key)
    if (!column || isFolded(column) === collapsed) return
    if (column.filteredOut) letIn(column)
    if (isFoldedByReader(column) === collapsed) return
    const next = new Set(toggled.value)
    if (!next.delete(key)) next.add(key)
    toggled.value = next
    try {
      storage()?.setItem(
        tableBoardStorageKey(params.schema.value.tableKey),
        JSON.stringify([...next]),
      )
    } catch {
      return
    }
  }

  /** Opening a column the filter leaves out is a change of filter, so the other layouts follow. */
  function letIn(column: Definition) {
    params.state.queryState.resetPagination()
    params.state.queryState.filters.value = openTableBoardFilters({
      context: params.context.value,
      filters: params.state.queryState.filters.value,
      schema: params.schema.value,
      value: column.value,
    })
  }

  function visit(key: string) {
    onScreen.value = key
    if (!visited.value.has(key)) visited.value = new Set([...visited.value, key])
  }

  /**
   * On a phone, going to a column the filter leaves out shows it and leaves the filter as it is:
   * the strip slides over others on its way. Its cards join the list only while it is on screen, so
   * « Select all » never takes cards the reader does not see.
   */
  function isReached(column: Pick<TableBoardColumnState, 'filteredOut' | 'key'>) {
    if (!column.filteredOut) return visited.value.has(column.key)
    return isMobile.value && replacesFilter.value && onScreen.value === column.key
  }

  function isWanted(key: string) {
    const column = definitions.value.find((candidate) => candidate.key === key)
    return column !== undefined && (!isFolded(column) || isReached(column))
  }

  /* ── loading ───────────────────────────────────────────────── */
  const sorting = computed(() => params.state.queryState.sorting.value)
  const request = computed(() =>
    createTableBoardRequest({
      context: params.context.value,
      filters: filters.value.source,
      schema: params.schema.value,
      sorting: sorting.value,
    }),
  )
  const scope = computed(() =>
    JSON.stringify({ filters: request.value.filters, search: request.value.search }),
  )

  const loaders = shallowRef<ReadonlyMap<string, ColumnLoader>>(new Map())
  watch(
    () => (isRemote.value ? definitions.value.map((column) => column.key).join('\n') : ''),
    () => {
      const wanted = isRemote.value ? definitions.value : []
      const next = new Map<string, ColumnLoader>()
      for (const column of wanted) {
        next.set(column.key, loaders.value.get(column.key) ?? openLoader(column.key, column.value))
      }
      for (const [key, loader] of loaders.value) if (!next.has(key)) loader.scope.stop()
      loaders.value = next
    },
    { immediate: true },
  )
  onScopeDispose(() => {
    for (const loader of loaders.value.values()) loader.scope.stop()
  })

  function openLoader(key: string, value: TableBoardValue): ColumnLoader {
    const own = effectScope(true)
    const query = own.run(() =>
      useColumnQuery({
        definition: () =>
          createTableBoardColumnQuery({
            context: params.context.value,
            request: request.value,
            schema: params.schema.value,
            value,
          }),
        enabled: () => ready.value && isWanted(key),
        queryClient,
      }),
    )
    if (!query) throw new Error('A board column could not be opened.')
    return { query: markRaw(query), scope: own }
  }

  /* A board the reader has seen before shows straight from the cache instead of booting. */
  if (active.value && isRemote.value && params.contextReady.value) {
    const first = definitions.value.find((column) => isWanted(column.key))
    const cached =
      first &&
      createTableBoardColumnQuery({
        context: params.context.value,
        request: request.value,
        schema: params.schema.value,
        value: first.value,
      })
    if (cached && queryClient.getQueryData(cached.queryKey) !== undefined) params.startup.start()
  }

  /* ── what the source says ──────────────────────────────────── */
  function rowId(row: GenericObject) {
    return String(resolveTableRowId({ row, rowKey: params.schema.value.rowKey }))
  }

  /** Rows the page replaced through `updateRow`, over the pages they came from. */
  const overrides = shallowRef<ReadonlyMap<string, GenericObject>>(new Map())
  watch([scope, sorting], () => (overrides.value = new Map()))

  /** Rows per column as the facets count them, or `null` for a column they say nothing of. */
  const facetCounts = computed(() => {
    const facet = params.facets.result.value.facets.find((entry) => entry.key === groupBy.value)
    if (!facet || facet.status === 'skipped') return null
    const counts = new Map(
      facet.options.map((option) => [tableBoardColumnKey(option.value), option.count]),
    )
    const none = tableBoardColumnKey(null)
    if (facet.missing !== undefined) counts.set(none, facet.missing)
    const limit = resolveTableGlobalFacetDescriptors(params.schema.value.filters?.ui ?? []).find(
      (descriptor) => descriptor.key === groupBy.value,
    )?.limit
    const listed = facet.options.length
    const isWhole =
      !facet.nextCursor && listed < (limit ?? Infinity) && listed >= (facet.total ?? 0)
    /* A value the source leaves out has no rows, unless the list was cut short before it. */
    return (key: string) => counts.get(key) ?? (isWhole && key !== none ? 0 : null)
  })

  const clientRows = computed(() => {
    const dealt = new Map<string, GenericObject[]>()
    if (!active.value || isRemote.value) return dealt
    for (const row of params.client.readRows(filters.value.source)) {
      const key = tableBoardKeyOfRow(row, groupBy.value)
      const rows = dealt.get(key)
      if (rows) rows.push(row)
      else dealt.set(key, [row])
    }
    return dealt
  })

  type Column = TableBoardColumnState & { updatedAt: number }

  const loaded = computed<Column[]>(() =>
    definitions.value.map((column) =>
      isRemote.value ? readRemoteColumn(column) : readClientColumn(column),
    ),
  )

  function readClientColumn(column: Definition): Column {
    const rows = clientRows.value.get(column.key) ?? []
    return {
      ...column,
      collapsed: isFolded(column),
      count: params.client.isPending.value ? null : rows.length,
      countExact: true,
      data: undefined,
      error: null,
      hasNextPage: false,
      isFetching: params.client.isFetching.value,
      isLoading: params.client.isPending.value,
      isLoadingMore: false,
      rows,
      updatedAt: params.client.updatedAt.value,
    }
  }

  function readRemoteColumn(column: Definition): Column {
    const query = loaders.value.get(column.key)?.query
    const pages = query?.data.value?.pages ?? []
    const results = pages.map((page) => readTableSourcePage(page))
    const last = results.at(-1)
    const rows = new Map<string, GenericObject>()
    for (const page of results) {
      for (const row of page.rows) {
        const id = rowId(row)
        if (!rows.has(id)) rows.set(id, overrides.value.get(id) ?? row)
      }
    }
    const facetCount = facetCounts.value?.(column.key) ?? null
    const complete = last !== undefined && !query?.hasNextPage.value
    /* A phone shows folded columns in full, and reads each one when the reader gets to it. */
    const isUnread =
      isMobile.value && (!column.filteredOut || replacesFilter.value) && facetCount !== 0
    return {
      ...column,
      collapsed: isFolded(column),
      count: last ? (last.rowCount ?? (complete ? rows.size : facetCount)) : facetCount,
      countExact: last && last.rowCount !== null ? last.exact : true,
      data: pages[0],
      error: query?.error.value ?? null,
      hasNextPage: query?.hasNextPage.value ?? false,
      isFetching: query?.isFetching.value ?? false,
      isLoading: (isWanted(column.key) || isUnread) && !last && !query?.error.value,
      isLoadingMore: query?.isFetchingNextPage.value ?? false,
      rows: [...rows.values()],
      updatedAt: last
        ? (query?.dataUpdatedAt.value ?? 0)
        : facetCount === null
          ? 0
          : params.facets.updatedAt.value,
    }
  }

  /** Rows given a new column by `updateRow` go there, before the reader's own moves apply. */
  const base = computed<Column[]>(() => {
    if (!overrides.value.size) return loaded.value
    const strayed = loaded.value.flatMap((column) =>
      column.rows
        .filter((row) => tableBoardKeyOfRow(row, groupBy.value) !== column.key)
        .map((row) => ({ from: column.key, row })),
    )
    return replayTableBoardMoves({
      columns: loaded.value,
      groupBy: groupBy.value,
      moves: strayed.flatMap(({ from, row }, index): TableBoardMove[] => {
        const id = rowId(row)
        const target = loaded.value.find(
          (column) => column.key === tableBoardKeyOfRow(row, groupBy.value),
        )
        if (!target || !overrides.value.has(id)) return []
        return [
          {
            after: null,
            askedAt: null,
            confirmed: false,
            final: false,
            from: [from],
            id: index,
            rowIds: [id],
            rows: [row],
            scope: scope.value,
            to: target.key,
            value: target.value,
          },
        ]
      }),
      rowId,
      scope: scope.value,
      sorting: sorting.value,
    })
  })

  /* ── moves ─────────────────────────────────────────────────── */
  const moves = useTableBoardMoves({
    columns: base,
    context: params.context,
    refetch,
    rowId,
    schema: params.schema,
    scope,
    sorting,
  })

  async function refetch(keys: readonly string[]) {
    await Promise.all(
      isRemote.value
        ? [
            ...keys.flatMap((key) => {
              const query = loaders.value.get(key)?.query
              return query?.data.value || query?.error.value ? [query.refetch()] : []
            }),
            params.facets.refetch(),
          ]
        : [params.client.refetch()],
    )
    /* TanStack hands results to Vue on its next timer tick, after `refetch` resolves. */
    await new Promise((resolve) => setTimeout(resolve, 0))
    overrides.value = new Map(
      [...overrides.value].filter(([id]) => {
        const key = moves.columnOf(id)?.key
        return key !== undefined && !keys.includes(key)
      }),
    )
  }

  /* ── the table's view of the board ─────────────────────────── */
  const columns = moves.columns
  const openColumns = computed(() =>
    columns.value.filter((column) =>
      column.filteredOut ? isReached(column) : !column.collapsed || isMobile.value,
    ),
  )
  /** The columns the list's own total is about: the ones the filter keeps, and the one looked at. */
  const listedColumns = computed(() =>
    columns.value.filter((column) => !column.filteredOut || isReached(column)),
  )

  /** The cards on screen as one list, for selection, exports and everything else the table does. */
  const data = computed<TableExternalState>(() => {
    const rows = new Map(
      openColumns.value.flatMap((column) =>
        column.rows.map((row): [string, GenericObject] => [rowId(row), row]),
      ),
    )
    /* A column nobody counted makes the total a floor: what the others hold, and its own cards. */
    const exact = listedColumns.value.every((column) => column.countExact && column.count !== null)
    return {
      count: exact ? 'exact' : 'capped',
      exact,
      hasNextPage: null,
      rowCount: listedColumns.value.reduce(
        (sum, column) => sum + (column.count ?? column.rows.length),
        0,
      ),
      rows: [...rows.values()],
    }
  })

  /** The same cards as the source gave them, before any move. */
  const sourceRows = computed(() => loaded.value.flatMap((column) => column.rows))

  const wantedLoaders = computed(() =>
    [...loaders.value].filter(([key]) => isWanted(key)).map(([, loader]) => loader.query),
  )
  /** Remote columns seen as one request: the board has answered once one of them has. */
  const refreshing = ref<boolean>(false)
  const status = computed(() => {
    const queries = wantedLoaders.value
    /* Reloading after a move and paging a column are the board's own business: nothing to signal. */
    const isQuiet = moves.syncing.value && !refreshing.value
    const isSuccess = queries.length === 0 || queries.some((query) => query.data.value)
    return {
      error:
        queries.length > 0 && queries.every((query) => query.error.value && !query.data.value)
          ? queries[0]?.error.value
          : null,
      isFetching:
        !isQuiet &&
        queries.some((query) => query.isFetching.value && !query.isFetchingNextPage.value),
      isPending: !isSuccess && queries.some((query) => query.isPending.value),
      isRefetching: !isQuiet && queries.some((query) => query.isRefetching.value),
      isReplacing: queries.some((query) => query.isPlaceholderData.value && query.isFetching.value),
      isSuccess: isSuccess && ready.value,
    }
  })

  async function refresh(): Promise<TableRefreshResult> {
    refreshing.value = true
    const results = await Promise.all(wantedLoaders.value.map((query) => query.refetch()))
    refreshing.value = false
    void params.facets.refetch()
    overrides.value = new Map()
    return {
      data: results.map((result) => result.data),
      error: results.find((result) => result.error)?.error ?? null,
    }
  }

  function updateRows(rows: readonly GenericObject[]) {
    overrides.value = new Map([
      ...overrides.value,
      ...rows.map((row): [string, GenericObject] => [rowId(row), row]),
    ])
  }

  /** A column being refetched is left alone: asking for more would cancel the newer answer. */
  function loadMore(key: string) {
    const query = loaders.value.get(key)?.query
    if (query?.hasNextPage.value && !query.isFetching.value) void query.fetchNextPage()
  }

  function retryColumn(key: string) {
    void loaders.value.get(key)?.query.refetch()
  }

  return {
    ...moves,
    active,
    data,
    definitions,
    hidesCards,
    isMobile,
    isRemote,
    loadMore,
    openColumns,
    refresh,
    replacesFilter,
    retryColumn,
    rowId,
    setCollapsed,
    sourceRows,
    status,
    updateRows,
    visit,
  }
}

function useColumnQuery(options: {
  definition: () => ReturnType<typeof createTableBoardColumnQuery>
  enabled: () => boolean
  queryClient: ReturnType<typeof useQueryClient>
}) {
  return useInfiniteQuery<
    TableRuntimeSourceResult,
    Error,
    InfiniteData<TableRuntimeSourceResult, string | null>,
    QueryKey,
    string | null
  >(
    computed(() => {
      const definition = options.definition()
      return {
        ...definition,
        enabled: options.enabled() && definition.enabled !== false,
        placeholderData: keepPreviousData,
        refetchOnWindowFocus: QUERY_DEFAULTS.refetchOnWindowFocus,
        staleTime: QUERY_DEFAULTS.staleTime.data,
      }
    }),
    options.queryClient,
  )
}

export type UseTableBoardReturn = ReturnType<typeof useTableBoard>
