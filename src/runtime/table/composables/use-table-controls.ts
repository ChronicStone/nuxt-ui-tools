import { computed, ref } from 'vue'
import type { ComputedRef } from 'vue'

import { useResponsiveValue } from '#ui-tools/shared'

import { isBoolean, isFunction, isObject, isString } from '../../shared/utils/predicate'
import type {
  TableControlsSchema,
  TableLayout,
  TableLayoutControl,
  TableSchemaView,
} from '../types'
import { resolveOfferedTableFilters } from '../utils/filters/layouts'
import type { useTableLayout } from './use-table-layout'
import type { useTableRowSummary } from './use-table-row-summary'

export interface UseTableControlsParams {
  schema: ComputedRef<TableSchemaView>
  layout: ReturnType<typeof useTableLayout>
  rowSummary: ReturnType<typeof useTableRowSummary>
}

export function useTableControls(options: UseTableControlsParams) {
  const columnsPanelOpen = ref<boolean>(false)
  const columnsPanelSearch = ref<string>('')

  const tableLayout = options.layout.activeLayout
  const rawControls = {
    actions: responsiveControl('actions'),
    columns: responsiveControl('columns'),
    filters: responsiveControl('filters'),
    layout: responsiveControl('layout'),
    refresh: responsiveControl('refresh'),
    sort: responsiveControl('sort'),
    summary: responsiveControl('summary'),
  }
  const headerControls = computed<Record<keyof TableControlsSchema, boolean>>(() => ({
    actions:
      Boolean(rawControls.actions[tableLayout.value].value) &&
      Boolean(options.schema.value.toolbarActions?.length),
    columns:
      Boolean(rawControls.columns[tableLayout.value].value) &&
      tableLayout.value === 'table' &&
      !options.rowSummary.active.value,
    filters:
      Boolean(rawControls.filters[tableLayout.value].value) &&
      resolveOfferedTableFilters({ layout: tableLayout.value, schema: options.schema.value })
        .length > 0,
    layout:
      Boolean(rawControls.layout[tableLayout.value].value) &&
      options.layout.available.value.length > 1,
    refresh: Boolean(rawControls.refresh[tableLayout.value].value),
    /* Summary rows have no column headers to sort by, so the menu stands in for them. */
    sort:
      Boolean(rawControls.sort[tableLayout.value].value) &&
      (hasSortOptions(tableLayout.value) || options.rowSummary.active.value),
    summary:
      Boolean(rawControls.summary[tableLayout.value].value) && options.rowSummary.available.value,
  }))
  const layoutState = computed(() => ({
    active: tableLayout.value,
    available: options.layout.available.value,
  }))

  function hasSortOptions(layout: TableLayout) {
    return layout !== 'table' && Boolean(options.schema.value[layout]?.sortOptions?.length)
  }

  function setTableLayout(layout: TableLayout) {
    options.layout.activeLayout.value = layout
  }

  function responsiveControl(key: keyof TableControlsSchema) {
    return {
      board: useResponsiveValue(() => resolveControl(key, 'board'), 'boolean'),
      grid: useResponsiveValue(() => resolveControl(key, 'grid'), 'boolean'),
      table: useResponsiveValue(() => resolveControl(key, 'table'), 'boolean'),
    }
  }

  function resolveControl(key: keyof TableControlsSchema, layout: TableLayout) {
    const configured = options.schema.value.controls?.[key]
    const value = isFunction(configured) ? configured() : configured

    if (value === undefined) return 'true'
    if (isBoolean(value) || isString(value)) return String(value)
    if (!isLayoutControlMap(value)) return 'true'
    return String(value[layout] ?? true)
  }

  return {
    columnsPanelOpen,
    columnsPanelSearch,
    headerControls,
    layoutState,
    rawControls,
    setTableLayout,
    tableLayout,
  }
}

function isLayoutControlMap(
  value: TableLayoutControl | null,
): value is Partial<Record<TableLayout, boolean | string>> {
  return isObject(value)
}
