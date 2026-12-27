import { computed } from 'vue'
import type { ComputedRef } from 'vue'

import type { TableFilterState, TableResolvedFilterGroup, TableSchemaView } from '../types'
import {
  applyTableLayoutFilters,
  createResolvedFilterState,
  withoutQueryFilterRules,
} from '../utils'
import { useQueryState } from './use-query-state'
import type { useTableLayout } from './use-table-layout'

export interface UseTableStateParams {
  schema: ComputedRef<TableSchemaView>
  layout: ReturnType<typeof useTableLayout>
}

export function useTableState(params: UseTableStateParams) {
  const queryState = useQueryState({
    activeLayout: params.layout.activeLayout,
    schema: params.schema,
  })

  /** What the layout on screen takes into account of the filters the reader set. */
  const appliedFilters = computed<TableFilterState>(() =>
    applyTableLayoutFilters({
      filters: queryState.filters.value,
      layout: params.layout.activeLayout.value,
      schema: params.schema.value,
    }),
  )
  const resolvedFilterState = computed<TableResolvedFilterGroup<string>>(() =>
    createResolvedFilterState({
      definitions: params.schema.value.filters?.ui ?? [],
      filters: appliedFilters.value,
      staticFilters: params.schema.value.filters?.static,
    }),
  )
  const rowFilterState = computed(() => resolveRowFilters(appliedFilters.value))

  /** The conditions a client source checks on its rows. */
  function resolveRowFilters(filters: TableFilterState): TableResolvedFilterGroup<string> {
    const definitions = params.schema.value.filters?.ui ?? []
    return createResolvedFilterState({
      definitions,
      filters: withoutQueryFilterRules({ definitions, filters }),
      staticFilters: params.schema.value.filters?.static,
    })
  }

  return {
    appliedFilters,
    queryState,
    resolveRowFilters,
    resolvedFilterState,
    rowFilterState,
  }
}
