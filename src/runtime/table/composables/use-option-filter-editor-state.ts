import { computed, ref, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'

import { isNullish } from '../../shared/utils/predicate'
import { TABLE_FILTER_NONE_VALUE } from '../constants/query-state'
import type {
  TableOptionFilterDefinition,
  TableOptionFilterOperator,
  TableResolvedFilterOptionEntry,
  TableSchemaView,
} from '../types'
import {
  collectSelectedBranchIds,
  collectSelectableDescendantValues,
  flattenFilterOptionEntries,
  flattenVisibleFilterOptionTree,
  resolveOptionFilterUi,
} from '../utils'
import { toRowOptionEntry } from '../utils/filters/options'
import type { UseTableDataReturn } from './use-table-data'
import { useTableFilterOptions } from './use-table-filter-options'
import type { useTableFilters } from './use-table-filters'

type PrimitiveFilterValue = string | number | boolean

export interface UseOptionFilterEditorStateParams {
  definition: TableOptionFilterDefinition
  operator: Ref<TableOptionFilterOperator>
  selectedValues: Ref<PrimitiveFilterValue[]>
  searchQuery: Ref<string>
  active?: Ref<boolean>
  ready?: Ref<boolean>
  filters: ReturnType<typeof useTableFilters>
  queryContent: Pick<UseTableDataReturn, 'facets' | 'facetsBaseContext'>
  schema: ComputedRef<TableSchemaView>
  setSelectedValues: (values: PrimitiveFilterValue[]) => void
}

export function useOptionFilterEditorState(options: UseOptionFilterEditorStateParams) {
  const expandedIds = ref<Set<string>>(new Set())

  const optionSource = useTableFilterOptions({
    active: options.active,
    definition: options.definition,
    filters: options.filters,
    queryContent: options.queryContent,
    ready: options.ready,
    schema: options.schema,
    searchQuery: options.searchQuery,
  })

  const filterUi = computed(() => resolveOptionFilterUi(options.definition, options.operator.value))

  /** A value's count is pending until its facet answers; the none entry has one only when the server sends `missing`. */
  function isCountPending(entry: { count?: number; value?: PrimitiveFilterValue }) {
    return (
      optionSource.showCounts.value &&
      isNullish(entry.count) &&
      entry.value !== TABLE_FILTER_NONE_VALUE
    )
  }

  const frozenOrder = ref<Map<string, number> | null>(null)
  watch(
    [() => options.active?.value ?? true, () => optionSource.filteredEntries.value.length],
    ([active, count]) => {
      if (!active) {
        frozenOrder.value = null
        return
      }
      if (!frozenOrder.value && count > 0) {
        frozenOrder.value = new Map(
          optionSource.filteredEntries.value.map((entry, index) => [entryKey(entry), index]),
        )
      }
    },
    { immediate: true },
  )

  const displayEntries = computed(() => {
    const mapped = optionSource.filteredEntries.value.map((entry) => ({
      ...entry,
      icon: resolveRowIcon({
        entry,
        filterUi: filterUi.value,
      }),
      selected:
        !isNullish(entry.value) &&
        options.selectedValues.value.some((value) => String(value) === String(entry.value)),
    }))
    const order = frozenOrder.value
    if (!order) {
      return mapped
    }
    return mapped
      .map((entry, index) => ({ entry, rank: order.get(entryKey(entry)) ?? order.size + index }))
      .sort((left, right) => left.rank - right.rank)
      .map((item) => item.entry)
  })

  const displayTreeEntries = computed(() =>
    mapSelectedTreeEntries({
      entries: optionSource.filteredTreeEntries.value,
      filterUi: filterUi.value,
      selectedValues: options.selectedValues.value,
    }),
  )
  const selectedExpandedIds = computed(
    () => new Set(collectSelectedBranchIds(displayTreeEntries.value)),
  )

  const effectiveExpandedIds = computed(
    () =>
      new Set([
        ...optionSource.searchExpandedIds.value,
        ...selectedExpandedIds.value,
        ...expandedIds.value,
      ]),
  )
  const selectedValueKeys = computed(
    () => new Set(options.selectedValues.value.map((value) => String(value))),
  )
  const flatTreeEntryMap = computed(
    () =>
      new Map(
        flattenFilterOptionEntries(displayTreeEntries.value).map(
          (entry) => [entry.id, entry] as const,
        ),
      ),
  )

  const visibleTreeEntries = computed(() =>
    flattenVisibleFilterOptionTree({
      branchSelection: filterUi.value.tree.branchSelection,
      entries: displayTreeEntries.value,
      expandedIds: effectiveExpandedIds.value,
      selectable: filterUi.value.tree.selectable,
    }).map((entry) => {
      if (!entry.branchSelectable) {
        return {
          ...entry,
          countPending: isCountPending(entry),
          expanded: effectiveExpandedIds.value.has(entry.id),
          indeterminate: false,
        }
      }

      const sourceEntry = flatTreeEntryMap.value.get(entry.id)
      const descendantValues = sourceEntry
        ? collectSelectableDescendantValues({
            entry: sourceEntry,
            selectable: filterUi.value.tree.selectable,
          })
        : []
      const selectedCount = descendantValues.filter((value) =>
        selectedValueKeys.value.has(String(value)),
      ).length

      return {
        ...entry,
        countPending: isCountPending(entry),
        expanded: effectiveExpandedIds.value.has(entry.id),
        indeterminate: selectedCount > 0 && selectedCount < descendantValues.length,
        selected: descendantValues.length > 0 && selectedCount === descendantValues.length,
      }
    }),
  )

  const flatRadioItems = computed(() =>
    displayEntries.value.map((entry) => ({
      color: entry.color,
      count: optionSource.showCounts.value ? entry.count : undefined,
      countPending: isCountPending(entry),
      icon: entry.icon,
      label: entry.label,
      entry,
      truncate: filterUi.value.row.truncate,
      value: String(entry.value),
    })),
  )

  const flatRadioValue = computed({
    get: () =>
      isNullish(options.selectedValues.value[0])
        ? undefined
        : String(options.selectedValues.value[0]),
    set: (value: string | undefined) => {
      if (isNullish(value)) {
        return
      }

      const match = displayEntries.value.find((entry) => String(entry.value) === value)
      if (!match) {
        return
      }

      options.setSelectedValues([match.value])
    },
  })

  const treeRadioItems = computed(() =>
    visibleTreeEntries.value.map((entry) => ({
      color: entry.color,
      count: optionSource.showCounts.value ? entry.count : undefined,
      countPending: isCountPending(entry),
      depth: entry.depth,
      disabled: !entry.selectable,
      expandable: entry.expandable,
      expanded: entry.expanded,
      icon: entry.icon,
      id: entry.id,
      label: entry.label,
      selectable: entry.selectable,
      truncate: filterUi.value.row.truncate,
      value: entry.id,
    })),
  )

  const treeRadioValue = computed({
    get: () => {
      const selected = options.selectedValues.value[0]
      if (isNullish(selected)) {
        return
      }

      return visibleTreeEntries.value.find(
        (entry) => !isNullish(entry.value) && String(entry.value) === String(selected),
      )?.id
    },
    set: (value: string | undefined) => {
      if (isNullish(value)) {
        return
      }

      const match = visibleTreeEntries.value.find((entry) => entry.id === value)
      if (!match || !match.selectable || isNullish(match.value)) {
        return
      }

      options.setSelectedValues([match.value])
    },
  })

  const triggerSummary = computed(() => {
    if (!options.selectedValues.value.length) {
      return ''
    }

    const labels = optionSource.sourceEntries.value
      .filter(
        (entry) =>
          !isNullish(entry.value) &&
          options.selectedValues.value.some((value) => String(value) === String(entry.value)),
      )
      .map((entry) => entry.label)

    if (!labels.length) {
      return `${options.selectedValues.value.length} selected`
    }
    if (labels.length === 1) {
      return labels[0]
    }
    if (labels.length === 2) {
      return labels.join(', ')
    }
    return `${labels[0]}, ${labels[1]} +${labels.length - 2}`
  })

  function toggleValue(value: PrimitiveFilterValue) {
    const exists = options.selectedValues.value.some((entry) => String(entry) === String(value))

    if (filterUi.value.selection.mode === 'single') {
      if (exists) {
        if (!filterUi.value.selection.allowEmpty) {
          return
        }
        options.setSelectedValues([])
        return
      }

      options.setSelectedValues([value])
      return
    }

    if (exists) {
      if (!filterUi.value.selection.allowEmpty && options.selectedValues.value.length === 1) {
        return
      }

      options.setSelectedValues(
        options.selectedValues.value.filter((entry) => String(entry) !== String(value)),
      )
      return
    }

    if (
      !isNullish(filterUi.value.selection.max) &&
      options.selectedValues.value.length >= filterUi.value.selection.max
    ) {
      return
    }

    options.setSelectedValues([...options.selectedValues.value, value])
  }

  /** The options « Select all » acts on: the list in view, without the `source.none` entry. */
  const selectAllValues = computed(() => {
    const { selection, presentation } = filterUi.value
    const { enabled, hasMore } = optionSource.remote
    const offered =
      selection.selectAll &&
      selection.mode === 'multiple' &&
      isNullish(selection.max) &&
      presentation !== 'tree' &&
      !(enabled.value && hasMore.value)

    return offered
      ? displayEntries.value.flatMap((entry) =>
          isNullish(entry.value) || entry.value === TABLE_FILTER_NONE_VALUE ? [] : [entry.value],
        )
      : []
  })

  const selectAllState = computed<boolean | 'indeterminate' | null>(() => {
    const total = selectAllValues.value.length
    if (total < 2) return null
    const picked = selectAllValues.value.filter((value) =>
      selectedValueKeys.value.has(String(value)),
    ).length

    return picked === total || (picked > 0 && 'indeterminate')
  })

  function toggleAll() {
    const shown = new Set(selectAllValues.value.map(String))
    const others = options.selectedValues.value.filter((value) => !shown.has(String(value)))
    if (selectAllState.value !== true) {
      options.setSelectedValues([...others, ...selectAllValues.value])
      return
    }
    if (!filterUi.value.selection.allowEmpty && !others.length) return
    options.setSelectedValues(others)
  }

  function toggleTreeEntry(entry: {
    value?: PrimitiveFilterValue
    selectable: boolean
    branchSelectable?: boolean
    expandable: boolean
    id: string
  }) {
    if (entry.branchSelectable) {
      toggleBranchSelection(entry.id)
      return
    }

    if (!entry.selectable) {
      if (entry.expandable) {
        toggleExpanded(entry.id)
      }
      return
    }

    if (isNullish(entry.value)) {
      return
    }
    toggleValue(entry.value)
  }

  function toggleExpanded(id: string) {
    const next = new Set(expandedIds.value)
    if (next.has(id)) {
      next.delete(id)
    } else {
      next.add(id)
    }
    expandedIds.value = next
  }

  function toggleBranchSelection(id: string) {
    if (filterUi.value.selection.mode !== 'multiple') {
      return
    }

    const entry = flatTreeEntryMap.value.get(id)
    if (!entry) {
      return
    }

    const descendantValues = collectSelectableDescendantValues({
      entry,
      selectable: filterUi.value.tree.selectable,
    })
    if (!descendantValues.length) {
      if (entry.children.length) {
        toggleExpanded(id)
      }
      return
    }

    const currentKeys = selectedValueKeys.value
    const allSelected = descendantValues.every((value) => currentKeys.has(String(value)))

    if (allSelected) {
      const nextValues = options.selectedValues.value.filter(
        (value) => !descendantValues.some((descendant) => String(descendant) === String(value)),
      )

      if (!filterUi.value.selection.allowEmpty && !nextValues.length) {
        return
      }
      options.setSelectedValues(nextValues)
      return
    }

    const missingValues = descendantValues.filter((value) => !currentKeys.has(String(value)))
    const nextValues = [...options.selectedValues.value, ...missingValues]

    if (
      !isNullish(filterUi.value.selection.max) &&
      nextValues.length > filterUi.value.selection.max
    ) {
      return
    }

    options.setSelectedValues(nextValues)
  }

  function resetExpandedIds() {
    expandedIds.value = new Set()
  }

  return {
    displayEntries,
    filterUi,
    flatRadioItems,
    flatRadioValue,
    optionSource,
    resetExpandedIds,
    selectAllState,
    toggleAll,
    toggleExpanded,
    toggleTreeEntry,
    toggleValue,
    treeRadioItems,
    treeRadioValue,
    triggerSummary,
    visibleTreeEntries,
  }
}

function resolveRowIcon(options: {
  entry: { label: string; value?: PrimitiveFilterValue; count?: number; icon?: string }
  filterUi: ReturnType<typeof resolveOptionFilterUi>
}) {
  const option = toRowOptionEntry(options.entry)
  return (option && options.filterUi.row.getIcon?.(option)) ?? options.entry.icon
}

function mapSelectedTreeEntries(options: {
  entries: TableResolvedFilterOptionEntry[]
  selectedValues: PrimitiveFilterValue[]
  filterUi: ReturnType<typeof resolveOptionFilterUi>
}): TableResolvedFilterOptionEntry[] {
  return options.entries.map((entry) => ({
    ...entry,
    children: mapSelectedTreeEntries({
      entries: entry.children,
      filterUi: options.filterUi,
      selectedValues: options.selectedValues,
    }),
    icon: resolveRowIcon({
      entry,
      filterUi: options.filterUi,
    }),
    selected:
      !isNullish(entry.value) &&
      options.selectedValues.some((value) => String(value) === String(entry.value)),
  }))
}

function entryKey(entry: { id: string; value?: string | number | boolean }) {
  return entry.value === undefined ? entry.id : String(entry.value)
}
