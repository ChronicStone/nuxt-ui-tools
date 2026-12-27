import type {
  TableFilterState,
  TableLayout,
  TableSchemaView,
  TableUiFilterDefinition,
} from '../../types'

interface TableFilterLayoutOptions {
  schema: TableSchemaView
  layout: TableLayout
}

/** The filters a layout shows: the ones that name it, or name none and are not its columns. */
export function resolveOfferedTableFilters(
  options: TableFilterLayoutOptions,
): TableUiFilterDefinition[] {
  return (options.schema.filters?.ui ?? []).filter((definition) =>
    isOffered({ ...options, definition }),
  )
}

/**
 * The filters whose value counts in a layout: the ones it shows, and on a board the filter its
 * columns stand for, which says which of them are open. A filter whose `layouts` leave the board
 * out says nothing there: every column opens and loads its first cards.
 */
export function resolveAppliedTableFilters(
  options: TableFilterLayoutOptions,
): TableUiFilterDefinition[] {
  return (options.schema.filters?.ui ?? []).filter(
    (definition) =>
      isOffered({ ...options, definition }) ||
      (definition.layouts === undefined && isBoardColumnFilter({ ...options, definition })),
  )
}

/** The reader's filters without the ones the layout ignores, which keep their value elsewhere. */
export function applyTableLayoutFilters(
  options: TableFilterLayoutOptions & { filters: TableFilterState },
): TableFilterState {
  const definitions = options.schema.filters?.ui ?? []
  const applied = resolveAppliedTableFilters(options)
  if (applied.length === definitions.length) return options.filters
  const ignored = new Set(
    definitions
      .filter((definition) => !applied.includes(definition))
      .map((definition) => definition.key),
  )
  return { ...options.filters, ui: options.filters.ui.filter((rule) => !ignored.has(rule.key)) }
}

function isOffered(options: TableFilterLayoutOptions & { definition: TableUiFilterDefinition }) {
  return options.definition.layouts?.includes(options.layout) ?? !isBoardColumnFilter(options)
}

/** Whether the board's columns say what this filter says, so showing both would repeat it. */
function isBoardColumnFilter(
  options: TableFilterLayoutOptions & { definition: TableUiFilterDefinition },
) {
  const { definition, layout, schema } = options
  const none = definition.kind === 'option' ? definition.source?.none?.key : undefined
  return (
    layout === 'board' &&
    definition.key === schema.board?.groupBy &&
    !definition.resolve &&
    definition.behavior?.applyTo !== 'query' &&
    (none === undefined || none === definition.key)
  )
}
