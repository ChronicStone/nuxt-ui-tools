import { computed, ref, watch } from 'vue'
import type { ComputedRef } from 'vue'

import type { GenericObject, TableSchemaView } from '../types'
import { flattenTreeRows, hasConfiguredTableActions, resolveTableRowId } from '../utils'
import type { useTableData } from './use-table-data'
import type { useTableGroups } from './use-table-groups'
import type { useTableTree } from './use-table-tree'

export interface UseTableSelectionParams {
  schema: ComputedRef<TableSchemaView>
  queryContent: ReturnType<typeof useTableData>
  tree: ReturnType<typeof useTableTree>
  groups: ReturnType<typeof useTableGroups>
}

export function useTableSelection(options: UseTableSelectionParams) {
  const selectedKeys = ref<string[]>([])
  const bulkScope = ref<'selection' | 'all'>('selection')
  const lastTouchedRowId = ref<string | null>(null)
  /** Rows the tree adds to a selection scope: children are selectable unless limited to roots. */
  function withTreeRows(rows: GenericObject[]) {
    const childrenPath = options.schema.value.table?.tree?.children
    return childrenPath && options.tree.selectable.value === 'all'
      ? flattenTreeRows(rows, childrenPath)
      : rows
  }
  const pageRows = computed<GenericObject[]>(() =>
    withTreeRows(options.queryContent.data.value.rows),
  )

  const selectionEnabled = computed(() => {
    const mode =
      options.schema.value.table?.selection ?? options.schema.value.selection?.mode ?? 'auto'
    if (mode !== 'auto') {
      return mode
    }

    const { board } = options.queryContent
    return (
      hasConfiguredTableActions(options.schema.value) ||
      (board.active.value && board.isMovable.value)
    )
  })
  const selectionScope = computed<'page' | 'all'>(() => {
    if (options.schema.value.source.mode === 'remote') {
      return 'page'
    }
    return options.schema.value.selection?.scope ?? 'all'
  })
  const selectionRows = computed<GenericObject[]>(() =>
    selectionScope.value === 'all'
      ? withTreeRows(options.queryContent.selectableRows.value)
      : pageRows.value,
  )
  const pageRowIds = computed(() => pageRows.value.map((row, index) => getRowId({ index, row })))

  const scopeRowIds = computed(() =>
    selectionRows.value.map((row, index) => getRowId({ index, row })),
  )

  const rowSelection = computed({
    get: () =>
      Object.fromEntries(
        pageRowIds.value
          .filter((rowId) => selectedKeys.value.includes(rowId))
          .map((rowId) => [rowId, true]),
      ),
    set: (selection: Record<string, boolean> = {}) => setRowSelection({ selection }),
  })

  const selectedCount = computed(() => selectedKeys.value.length)

  const allSelected = computed(
    () =>
      scopeRowIds.value.length > 0 &&
      scopeRowIds.value.every((rowId) => selectedKeys.value.includes(rowId)),
  )

  const partiallySelected = computed(
    () =>
      !allSelected.value && scopeRowIds.value.some((rowId) => selectedKeys.value.includes(rowId)),
  )

  const selectedRows = computed(() =>
    selectionRows.value.filter((row, index) =>
      selectedKeys.value.includes(getRowId({ index, row })),
    ),
  )

  function getRowId(params: { row: GenericObject; index?: number }) {
    return String(
      resolveTableRowId({
        index: params.index,
        row: params.row,
        rowKey: options.schema.value.rowKey,
      }),
    )
  }

  function isRowSelected(params: { rowId: string }) {
    return selectedKeys.value.includes(params.rowId)
  }

  /** A checkbox standing for several rows: ticked when all are selected, mixed when some are. */
  function getRowsSelectionState(params: { rowIds: string[] }): boolean | 'indeterminate' {
    const selected = new Set(selectedKeys.value)
    const count = params.rowIds.filter((rowId) => selected.has(rowId)).length
    if (count === 0) return false
    return count === params.rowIds.length ? true : 'indeterminate'
  }

  function selectRows(params: { rowIds: string[] }) {
    if (!selectionEnabled.value) {
      return
    }

    selectedKeys.value = uniqueRowIds([...selectedKeys.value, ...params.rowIds])
  }

  function unselectRows(params: { rowIds: string[] }) {
    if (!selectionEnabled.value) {
      return
    }

    const removed = new Set(params.rowIds)
    selectedKeys.value = selectedKeys.value.filter((rowId) => !removed.has(rowId))
  }

  function clearSelection() {
    selectedKeys.value = []
    lastTouchedRowId.value = null
  }

  function selectAllRows() {
    if (!selectionEnabled.value) {
      return
    }

    selectedKeys.value = uniqueRowIds([...selectedKeys.value, ...scopeRowIds.value])
  }

  function setRowSelection(params: { selection: Record<string, boolean> }) {
    if (!selectionEnabled.value) {
      clearSelection()
      return
    }

    const visibleIds = new Set(pageRowIds.value)
    const preservedSelection = selectedKeys.value.filter((rowId) => !visibleIds.has(rowId))
    const nextVisibleSelection = Object.entries(params.selection)
      .filter(([, selected]) => Boolean(selected))
      .map(([rowId]) => rowId)

    selectedKeys.value = uniqueRowIds([...preservedSelection, ...nextVisibleSelection])
  }

  function toggleAllRows(params: { selected: boolean }) {
    if (params.selected) {
      selectAllRows()
      return
    }

    unselectRows({ rowIds: scopeRowIds.value })
  }

  function toggleRowSelection(params: { rowId: string; selected?: boolean; shiftKey?: boolean }) {
    if (!selectionEnabled.value) {
      return
    }

    const nextSelected = params.selected ?? !isRowSelected({ rowId: params.rowId })
    const targetRowIds =
      params.shiftKey && lastTouchedRowId.value
        ? getRangeRowIds({
            anchorRowId: lastTouchedRowId.value,
            targetRowId: params.rowId,
          })
        : [params.rowId]

    if (nextSelected) {
      selectRows({ rowIds: targetRowIds })
    } else {
      unselectRows({ rowIds: targetRowIds })
    }

    lastTouchedRowId.value = params.rowId
  }

  /** A tree's range runs over the rows on screen, so a closed branch is not selected unseen. */
  const rangeRowIds = computed(() => {
    if (options.tree.enabled.value) {
      return options.tree.visibleNodes.value
        .filter((node) => options.tree.isSelectable(node))
        .map((node) => node.id)
    }
    return options.groups.enabled.value ? options.groups.visibleRowIds.value : scopeRowIds.value
  })

  function getRangeRowIds(params: { anchorRowId: string; targetRowId: string }) {
    const anchorIndex = rangeRowIds.value.indexOf(params.anchorRowId)
    const targetIndex = rangeRowIds.value.indexOf(params.targetRowId)

    if (anchorIndex === -1 || targetIndex === -1) {
      return [params.targetRowId]
    }

    const start = Math.min(anchorIndex, targetIndex)
    const end = Math.max(anchorIndex, targetIndex)

    return rangeRowIds.value.slice(start, end + 1)
  }

  watch(
    scopeRowIds,
    (rowIds) => {
      if (!selectedKeys.value.length && !lastTouchedRowId.value) {
        return
      }

      const visibleIdSet = new Set(rowIds)
      selectedKeys.value = selectedKeys.value.filter((rowId) => visibleIdSet.has(rowId))

      if (lastTouchedRowId.value && !visibleIdSet.has(lastTouchedRowId.value)) {
        lastTouchedRowId.value = null
      }
    },
    { immediate: true },
  )

  function setBulkScope(scope: 'selection' | 'all') {
    bulkScope.value = scope
  }

  watch(selectedCount, (count) => {
    if (count === 0) {
      bulkScope.value = 'selection'
    }
  })

  return {
    allSelected,
    bulkScope,
    clearSelection,
    getRowId,
    getRowsSelectionState,
    isRowSelected,
    lastTouchedRowId,
    partiallySelected,
    rowSelection,
    selectAllRows,
    selectRows,
    selectedCount,
    selectedKeys,
    selectedRows,
    selectionEnabled,
    setBulkScope,
    setRowSelection,
    toggleAllRows,
    toggleRowSelection,
    unselectRows,
  }
}

function uniqueRowIds(rowIds: string[]) {
  return [...new Set(rowIds)]
}
