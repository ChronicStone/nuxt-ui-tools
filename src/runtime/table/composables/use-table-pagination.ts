import { computed, shallowRef, watch } from 'vue'
import type { ComputedRef } from 'vue'

import type { TableCountState, TableSchemaView } from '../types'
import {
  exactTableCountState,
  getDefaultPageSize,
  getPageSizeOptions,
  resolveTableRowCountFlags,
} from '../utils'
import type { useTableData } from './use-table-data'
import type { useTableLayout } from './use-table-layout'
import type { useTableState } from './use-table-state'

export interface UseTablePaginationParams {
  schema: ComputedRef<TableSchemaView>
  layout: ReturnType<typeof useTableLayout>
  state: ReturnType<typeof useTableState>
  queryContent: ReturnType<typeof useTableData>
}

export function useTablePagination(options: UseTablePaginationParams) {
  /**
   * Count of the last remote page that finished loading, and the page it was for: a remote table
   * keeps showing it while the next page loads.
   */
  const settledRemoteCount = shallowRef<TableCountState & { pageIndex: number }>({
    ...exactTableCountState(0),
    pageIndex: 1,
  })
  const mode = computed(() => options.state.queryState.pagination.value.mode)
  const loadedCount = computed(() => options.queryContent.data.value.rows.length)
  const countState = computed<TableCountState & { pageIndex: number }>(() => {
    if (options.schema.value.source.mode === 'remote') return settledRemoteCount.value
    const { count, exact, hasNextPage, rowCount } = options.queryContent.data.value
    return { count, exact, hasNextPage, pageIndex: currentPage.value, rowCount }
  })
  const rowCount = computed<number | null>(() => countState.value.rowCount)
  const countFlags = computed(() => resolveTableRowCountFlags(countState.value))
  const currentPage = computed(() => {
    const pagination = options.state.queryState.pagination.value
    return pagination.mode === 'offset' ? pagination.pageIndex : 1
  })
  const pageSize = computed(() => {
    const pagination = options.state.queryState.pagination.value
    if (pagination.mode === 'none') {
      return Math.max(1, loadedCount.value)
    }
    return pagination.pageSize
  })
  /**
   * Pages known to exist. An exact count gives them all. Otherwise the count does not reach the
   * last page, so the server's `hasNextPage` for the settled page opens one more, or closes the
   * list on it; without `hasNextPage`, a full page hints at another.
   */
  const totalPages = computed(() => {
    const size = Math.max(1, pageSize.value)
    const state = countState.value
    const counted = Math.max(1, Math.ceil((state.rowCount ?? loadedCount.value) / size))
    if (state.exact || mode.value !== 'offset') return counted
    if (state.hasNextPage === false) return Math.max(1, state.pageIndex)
    if (state.hasNextPage) return Math.max(counted, state.pageIndex + 1)
    return Math.max(counted, state.pageIndex + (loadedCount.value >= size ? 1 : 0))
  })
  const canPreviousPage = computed(() => mode.value === 'offset' && currentPage.value > 1)
  const canNextPage = computed(() => {
    if (mode.value === 'cursor') {
      return infiniteHasNextPage.value
    }
    if (mode.value === 'none') {
      return false
    }
    return currentPage.value < totalPages.value
  })
  const infiniteHasNextPage = computed(() => options.queryContent.infiniteQuery.hasNextPage.value)
  const isLoadingMore = computed(() => options.queryContent.infiniteQuery.isFetchingNextPage.value)
  const loadMoreError = computed(() =>
    options.queryContent.infiniteQuery.isFetchNextPageError.value
      ? options.queryContent.infiniteQuery.error.value
      : null,
  )
  const state = computed(() => ({
    ...countFlags.value,
    hasNextPage: canNextPage.value,
    hasPreviousPage: canPreviousPage.value,
    isLoadingMore: isLoadingMore.value,
    loadMoreError: loadMoreError.value,
    loadedCount: loadedCount.value,
    mode: mode.value,
    pageCount: totalPages.value,
    pageIndex: currentPage.value,
    pageSize: pageSize.value,
    totalCount: rowCount.value,
  }))
  const offsetState = computed(() => ({
    ...countFlags.value,
    hasNextPage: canNextPage.value,
    hasPreviousPage: canPreviousPage.value,
    loadedCount: loadedCount.value,
    mode: 'offset' as const,
    pageCount: totalPages.value,
    pageIndex: currentPage.value,
    pageSize: pageSize.value,
    totalCount: rowCount.value ?? loadedCount.value,
  }))
  const cursorState = computed(() => ({
    ...countFlags.value,
    hasNextPage: canNextPage.value,
    isLoadingMore: isLoadingMore.value,
    loadMoreError: loadMoreError.value,
    loadedCount: loadedCount.value,
    mode: 'cursor' as const,
    totalCount: rowCount.value,
  }))
  const noneState = computed(() => ({
    ...countFlags.value,
    loadedCount: loadedCount.value,
    mode: 'none' as const,
    totalCount: rowCount.value,
  }))
  const pageSizeOptions = computed(() =>
    getPageSizeOptions({
      layout: options.layout.activeLayout.value,
      schema: options.schema.value,
    }),
  )
  const compatiblePageSize = computed(() => {
    if (pageSizeOptions.value.includes(pageSize.value)) {
      return pageSize.value
    }

    return getDefaultPageSize({
      layout: options.layout.activeLayout.value,
      schema: options.schema.value,
    })
  })

  function setPage(page: number) {
    if (mode.value !== 'offset') {
      return
    }
    options.state.queryState.setOffsetPagination({
      pageIndex: Math.max(1, Math.min(page, totalPages.value)),
      pageSize: pageSize.value,
    })
  }

  function setPageSize(nextPageSize: number) {
    if (mode.value !== 'offset') {
      return
    }
    options.state.queryState.setOffsetPagination({ pageIndex: 1, pageSize: nextPageSize })
  }

  function next() {
    setPage(currentPage.value + 1)
  }

  function previous() {
    setPage(currentPage.value - 1)
  }

  function reset() {
    options.state.queryState.resetPagination()
  }

  async function loadMore() {
    if (mode.value !== 'cursor' || !infiniteHasNextPage.value || isLoadingMore.value) {
      return
    }
    return options.queryContent.infiniteQuery.fetchNextPage()
  }

  watch(
    [pageSizeOptions, compatiblePageSize],
    ([optionsList, nextPageSize]) => {
      if (mode.value !== 'offset') {
        return
      }
      if (optionsList.includes(pageSize.value)) {
        return
      }
      if (nextPageSize === pageSize.value) {
        return
      }

      setPageSize(nextPageSize)
    },
    { immediate: true },
  )

  watch(
    [
      () => options.queryContent.data.value,
      () => options.queryContent.status.value.isDataFetching,
      () => options.queryContent.query.isPlaceholderData.value,
      () => options.queryContent.query.isError.value && !options.queryContent.query.data.value,
    ],
    ([data, isFetching, isPlaceholder, failedEmpty]) => {
      // While this page's request is pending, or failed with nothing to show, the rows on screen are
      // the previous page's: their count and `hasNextPage` must not be filed under the current page.
      if (options.schema.value.source.mode !== 'remote' || isFetching || isPlaceholder) return
      if (failedEmpty) return
      const { count, exact, hasNextPage, rowCount: nextRowCount } = data
      settledRemoteCount.value = {
        count,
        exact,
        hasNextPage,
        pageIndex: currentPage.value,
        rowCount: nextRowCount,
      }
    },
    { immediate: true },
  )

  return {
    canNextPage,
    canPreviousPage,
    countFlags,
    currentPage,
    cursorState,
    isLoadingMore,
    loadMore,
    loadMoreError,
    loadedCount,
    mode,
    next,
    noneState,
    offsetState,
    pageSize,
    pageSizeOptions,
    previous,
    reset,
    rowCount,
    setPage,
    setPageSize,
    state,
    totalPages,
  }
}
