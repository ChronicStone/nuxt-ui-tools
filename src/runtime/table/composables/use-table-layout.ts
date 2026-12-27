import { computed } from 'vue'
import type { ComputedRef } from 'vue'

import { useQueryState, createEnumCodec } from '#ui-tools/query-state'
import { useResponsiveValue } from '#ui-tools/shared'

import { isFunction } from '../../shared/utils/predicate'
import { TABLE_LAYOUT_KEYS } from '../constants/layouts'
import type { TableLayout, TableSchemaView } from '../types'
import { syncViewportBreakpoint } from './use-data-list-breakpoint'

interface UseTableLayoutParams {
  schema: ComputedRef<TableSchemaView>
}

/**
 * Owns which layouts the schema offers here and now, and the one on screen. The reader's choice
 * lives in the URL; where it is not offered, the first layout that is takes its place.
 */
export function useTableLayout({ schema }: UseTableLayoutParams) {
  syncViewportBreakpoint()
  const defaultLayout = computed(() => schema.value.defaultLayout ?? 'table')
  const enabled = {
    board: useLayoutEnabled('board'),
    grid: useLayoutEnabled('grid'),
    table: useLayoutEnabled('table'),
  } satisfies Record<TableLayout, ComputedRef<boolean>>
  const available = computed<TableLayout[]>(() =>
    TABLE_LAYOUT_KEYS.filter((layout) => enabled[layout].value),
  )

  const chosenLayout = useQueryState({
    codec: createEnumCodec([...TABLE_LAYOUT_KEYS]),
    defaultValue: defaultLayout.value,
    key: 'l',
    omitDefault: true,
  })

  const activeLayout = computed<TableLayout>({
    get: () => {
      const chosen = chosenLayout.value
      return enabled[chosen].value ? chosen : (available.value[0] ?? chosen)
    },
    set: (layout) => {
      chosenLayout.value = layout
    },
  })

  function useLayoutEnabled(layout: TableLayout) {
    const configured = () => Boolean(schema.value[layout])
    const value = useResponsiveValue(() => {
      const option = schema.value[layout]?.enabled
      return String((isFunction(option) ? option() : option) ?? configured())
    }, 'boolean')
    return computed(() => value.value ?? configured())
  }

  return {
    activeLayout,
    available,
    gridEnabled: enabled.grid,
    tableEnabled: enabled.table,
  }
}
