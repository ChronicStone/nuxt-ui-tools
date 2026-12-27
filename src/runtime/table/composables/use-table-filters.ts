import { computed } from 'vue'
import type { ComputedRef } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import { isBoolean, isNumber, isString, isNullish } from '../../shared/utils/predicate'
import type {
  TableFilterOptionEntry,
  TableFilterOperator,
  TableFilterPrimitiveValue,
  TableQueryStateFilterRule,
  TableQueryStateFilterValue,
  TableSchemaView,
  TableUiFilterDefinition,
} from '../types'
import {
  buildFilterPreview,
  createFilterValueForOperator,
  flattenFilterOptionEntries,
  getFilterLabelText,
  mergeTableFilterDefaultRules,
  resolveTableActiveFilterRules,
  resolveOfferedTableFilters,
  resolveTableFilterDefaultRules,
  resolveFilterOptionEntries,
} from '../utils'
import type { FilterPreviewOptionEntry } from '../utils/filters/preview'
import type { UseTableDataReturn } from './use-table-data'
import { useTableFilterSelectedOptions } from './use-table-filter-selected-options'
import type { useTableLayout } from './use-table-layout'
import { useTableSearch } from './use-table-search'
import type { useTableState } from './use-table-state'

export interface UseTableFiltersParams {
  schema: ComputedRef<TableSchemaView>
  layout: ReturnType<typeof useTableLayout>
  state: ReturnType<typeof useTableState>
  queryContent: Pick<UseTableDataReturn, 'rawData' | 'data'>
}

export function useTableFilters(params: UseTableFiltersParams) {
  const { t } = useUiToolsLocale()
  const search = useTableSearch({
    queryState: params.state.queryState,
    schema: params.schema,
  })

  const definitions = computed<TableUiFilterDefinition[]>(
    () => params.schema.value.filters?.ui ?? [],
  )
  /** The filters the layout on screen shows. */
  const offeredDefinitions = computed<TableUiFilterDefinition[]>(() =>
    resolveOfferedTableFilters({
      layout: params.layout.activeLayout.value,
      schema: params.schema.value,
    }),
  )
  const effectiveUiFilters = computed<TableQueryStateFilterRule[]>(
    () => params.state.queryState.filters.value.ui ?? [],
  )
  const defaultUiFilters = computed<TableQueryStateFilterRule[]>(() =>
    resolveTableFilterDefaultRules(definitions.value),
  )
  const activeUiFilters = computed<TableQueryStateFilterRule[]>(() =>
    resolveTableActiveFilterRules({
      definitions: offeredDefinitions.value,
      rules: effectiveUiFilters.value.filter((rule) => !isHidden(rule)),
    }),
  )
  const hasActiveUiFilters = computed(() => activeUiFilters.value.length > 0)

  /** The rule of a filter the layout on screen does not show. */
  function isHidden(rule: TableQueryStateFilterRule) {
    return (
      definitions.value.some((definition) => definition.key === rule.key) &&
      !offeredDefinitions.value.some((definition) => definition.key === rule.key)
    )
  }

  const selectedOptions = useTableFilterSelectedOptions({
    definitions: offeredDefinitions,
    rules: effectiveUiFilters,
  })

  function getDefinition(input: { key: string }) {
    return definitions.value.find(
      (definition: TableUiFilterDefinition) => definition.key === input.key,
    )
  }

  function getFilterState(input: { key: string }) {
    return effectiveUiFilters.value.find(
      (rule: TableQueryStateFilterRule) => rule.key === input.key,
    )
  }

  function getActiveFilterState(input: { key: string }) {
    return activeUiFilters.value.find((rule: TableQueryStateFilterRule) => rule.key === input.key)
  }

  function getDefaultFilterState(input: { key: string }) {
    return defaultUiFilters.value.find((rule: TableQueryStateFilterRule) => rule.key === input.key)
  }

  function getFilterOptionEntries(input: {
    key: string
    entries?: TableFilterOptionEntry[]
    facetCounts?: { value: string | number | boolean; count: number }[]
  }) {
    const definition = getDefinition({ key: input.key })

    if (!definition) {
      return []
    }

    const rule = getFilterState({ key: input.key })
    const selectedValues = Array.isArray(rule?.value)
      ? rule.value
      : isNullish(rule?.value)
        ? []
        : [rule.value]

    return flattenFilterOptionEntries(
      resolveFilterOptionEntries({
        definition,
        deriveCounts: false,
        facetCounts: input.facetCounts,
        options: input.entries,
        rows: [],
        selectedValues,
      }),
    ).filter(
      (entry): entry is typeof entry & { value: string | number | boolean } =>
        !isNullish(entry.value),
    )
  }

  function getFilterPreview(input: { key: string; entries?: FilterPreviewOptionEntry[] }) {
    const definition = getDefinition({ key: input.key })

    if (!definition) {
      return {
        ...buildFilterPreview({
          definition: {
            key: input.key,
            kind: 'text',
            label: input.key,
          },
        }),
        active: false,
        dirty: false,
      }
    }

    const preview = buildFilterPreview({
      definition,
      optionEntries: withSelectedOptions(input.key, input.entries),
      rule: getFilterState({ key: input.key }),
    })

    const rule = getFilterState({ key: input.key })
    const hasValue = Boolean(preview.tags?.length) || Boolean(preview.summary)

    return {
      ...preview,
      active: !isNullish(rule) && hasValue,
      dirty: !isNullish(getActiveFilterState({ key: input.key })),
    }
  }

  /** Adds the known options of remote filters' committed values to the entries a preview reads. */
  function withSelectedOptions(key: string, entries: FilterPreviewOptionEntry[] = []) {
    const listed = new Set(entries.map((entry) => String(entry.value)))
    const missing = selectedOptions
      .getSelectedOptions(key)
      .filter((entry) => !listed.has(String(entry.value)))
    return missing.length
      ? [
          ...entries,
          ...missing.map((entry) => ({
            color: entry.color,
            icon: entry.icon,
            label: getFilterLabelText({ label: entry.label }),
            value: entry.value,
          })),
        ]
      : entries
  }

  function getFilterOperator(input: { key: string }) {
    const definition = getDefinition({ key: input.key })
    const rule = getFilterState({ key: input.key })

    if (rule?.operator) {
      return rule.operator
    }

    return definition ? getFilterOperators(input.key)[0] : undefined
  }

  function getFilterOperators(key: string) {
    return getFilterOperatorsForDefinition(getDefinition({ key }))
  }

  function getFilterOperatorOptions(input: { key: string }) {
    return getFilterOperators(input.key).map((operator) => ({
      label: t(`table.filters.operators.${operator}`),
      value: operator,
    }))
  }

  function setFilterOperator(input: { key: string; operator: TableFilterOperator }) {
    const currentRule = getFilterState({ key: input.key })

    if (currentRule) {
      updateFilter(input.key, {
        operator: input.operator,
      })
      return
    }

    addFilter(
      input.key,
      getDefaultFilterValueForOperator({
        key: input.key,
        operator: input.operator,
      }),
      {
        operator: input.operator,
      },
    )
  }

  function getDefaultFilterValueForOperator(input: { key: string; operator: TableFilterOperator }) {
    return createFilterValueForOperator({
      definition: getDefinition({ key: input.key }),
      operator: input.operator,
    })
  }

  function setOptionFilterValues(input: {
    key: string
    values: TableFilterPrimitiveValue[]
    operator?: TableFilterOperator
  }) {
    const currentRule = getFilterState({ key: input.key })

    if (!input.values.length) {
      apiRemoveFilter({ key: input.key })
      return
    }

    addFilter(input.key, input.values, {
      operator: resolveActiveOperator({
        currentOperator: currentRule?.operator,
        inputOperator: input.operator,
      }),
    })
  }

  function toggleOptionFilterValue(input: {
    key: string
    value: TableFilterPrimitiveValue
    operator?: TableFilterOperator
  }) {
    const currentRule = getFilterState({ key: input.key })
    const currentValues = Array.isArray(currentRule?.value)
      ? currentRule.value.filter(
          <TValue>(value: TValue): value is TValue & (string | number | boolean) =>
            isString(value) || isNumber(value) || isBoolean(value),
        )
      : isNullish(currentRule?.value)
        ? []
        : isString(currentRule.value) || isNumber(currentRule.value) || isBoolean(currentRule.value)
          ? [currentRule.value]
          : []

    const nextValues = currentValues.some((value) => String(value) === String(input.value))
      ? currentValues.filter((value) => String(value) !== String(input.value))
      : [...currentValues, input.value]

    setOptionFilterValues({
      key: input.key,
      operator: input.operator,
      values: nextValues,
    })
  }

  function setScalarFilterValue(input: {
    key: string
    value: TableQueryStateFilterValue | null | undefined
    operator?: TableFilterOperator
  }) {
    const currentRule = getFilterState({ key: input.key })

    if (isNullish(input.value) || input.value === '') {
      apiRemoveFilter({ key: input.key })
      return
    }

    addFilter(input.key, input.value, {
      operator: resolveActiveOperator({
        currentOperator: currentRule?.operator,
        inputOperator: input.operator,
      }),
    })
  }

  function apiRemoveFilter(input: { key: string }) {
    removeFilter(input.key)
  }

  function addFilter(
    key: string,
    value: TableQueryStateFilterValue,
    options?: { operator?: TableFilterOperator },
  ) {
    const nextRule: TableQueryStateFilterRule = { key, value }
    if (options?.operator) {
      nextRule.operator = options.operator
    }

    params.state.queryState.resetPagination()
    params.state.queryState.filters.value = {
      ...params.state.queryState.filters.value,
      ui: [
        ...params.state.queryState.filters.value.ui.filter((filter) => filter.key !== key),
        nextRule,
      ],
    }
  }

  function updateFilter(key: string, patch: Partial<TableQueryStateFilterRule>) {
    const currentRule = getFilterState({ key })

    if (!currentRule) {
      return
    }

    addFilter(key, patch.value ?? currentRule.value, {
      operator: patch.operator ?? currentRule.operator,
    })
  }

  function removeFilter(key: string) {
    const defaultRule = defaultUiFilters.value.find((filter) => filter.key === key)

    params.state.queryState.resetPagination()
    params.state.queryState.filters.value = {
      ...params.state.queryState.filters.value,
      ui: [
        ...params.state.queryState.filters.value.ui.filter((filter) => filter.key !== key),
        ...(defaultRule ? [defaultRule] : []),
      ],
    }
  }

  /** Clears what the reader sees: a filter this layout does not show keeps its value. */
  function clearAllFilters() {
    params.state.queryState.resetPagination()
    params.state.queryState.filters.value = {
      ...params.state.queryState.filters.value,
      ui: [
        ...defaultUiFilters.value.filter((rule) => !isHidden(rule)),
        ...effectiveUiFilters.value.filter(isHidden),
      ],
    }
  }

  function replaceFilters(input: { rules: TableQueryStateFilterRule[] }) {
    params.state.queryState.resetPagination()
    params.state.queryState.filters.value = {
      ...params.state.queryState.filters.value,
      ui: mergeTableFilterDefaultRules({
        definitions: definitions.value,
        rules: input.rules,
      }),
    }
  }

  return {
    activeUiFilters,
    clearAllFilters,
    clearFilter: apiRemoveFilter,
    definitions,
    effectiveUiFilters,
    getActiveFilterState,
    getDefaultFilterState,
    getDefaultFilterValueForOperator,
    getDefinition,
    getFilterLabelText,
    getFilterOperator,
    getFilterOperatorOptions,
    getFilterOptionEntries,
    getFilterPreview,
    getFilterState,
    hasActiveSearch: search.hasActiveSearch,
    hasActiveUiFilters,
    offeredDefinitions,
    replaceFilters,
    searchPlaceholder: search.searchPlaceholder,
    searchQuery: search.searchQuery,
    selectedOptions,
    setFilterOperator,
    setOptionFilterValues,
    setScalarFilterValue,
    toggleOptionFilterValue,
  }
}

function resolveActiveOperator(options: {
  inputOperator?: TableFilterOperator
  currentOperator?: TableFilterOperator
}) {
  return options.inputOperator ?? options.currentOperator
}

function getFilterOperatorsForDefinition(
  definition: TableUiFilterDefinition | undefined,
): TableFilterOperator[] {
  if (!definition) {
    return []
  }

  const defaultOperator =
    definition.behavior?.defaultOperator ??
    (definition.kind === 'text' ? 'contains' : definition.kind === 'option' ? 'isAnyOf' : 'is')

  return [...new Set([defaultOperator, ...(definition.behavior?.operators ?? [])])]
}
