import type { QueryKey } from '@tanstack/vue-query'
import type { VNodeChild } from 'vue'

import type {
  RemoteOptionsPageRequest,
  RemoteOptionsPagination,
  RemoteOptionsResult,
  RemoteOptionsSearch,
} from '../../shared/types/remote-options'
import type {
  TableFilterOperator,
  TableQueryStateFilterRule,
  TableQueryStateFilterValue,
} from './query-state'
import type {
  TableFacetExecutionResult,
  TableFacetRequestDescriptor,
  TableFacetsContext,
  TableQueryDefinition,
} from './source'
import type {
  GenericObject,
  RenderableType,
  TableFieldPath,
  TableKnownFieldPath,
  TableLayout,
  TableTextValue,
} from './utils'

export { type TableFilterOperator } from './query-state'

export interface TableSearchFilter<TRow extends GenericObject = GenericObject> {
  fields: TableFieldPath<TRow>[]
  placeholder?: TableTextValue
}

export type TableFilterPrimitiveValue = string | number | boolean

export type TableTextFilterOperator = 'contains' | 'is' | 'isNot'
export type TableOptionFilterOperator = 'is' | 'isAnyOf' | 'isNot'
export type TableBooleanFilterOperator = 'is' | 'isNot'
export type TableNumberFilterOperator = 'is' | 'isNot' | 'gt' | 'gte' | 'lt' | 'lte' | 'between'
export type TableDateFilterOperator = 'is' | 'isNot' | 'before' | 'after' | 'between'
export type TableScalarDateFilterOperator = Exclude<TableDateFilterOperator, 'between'>
export type TableFilterCommitMode = 'manual' | 'auto'
export type TableFilterPreviewMode = 'auto' | 'summary' | 'tags'
/**
 * Where a filter sits. `tag`: always in the bar (the default unless the app config sets
 * `dataList.filters.defaultLocation`). `auto`: in the bar when it has a default value, a value or a
 * favorite star, otherwise behind « + Filtre ». `tag-dynamic`: like `auto`, but a default value does
 * not pin it. `panel`: in the filter panel.
 */
export type TableFilterDisplayLocation = 'auto' | 'tag' | 'panel' | 'tag-dynamic'
export type TableFilterDisplayLocationValue = TableFilterDisplayLocation | string

export interface TableFilterBehaviorCommon<
  TOperator extends TableFilterOperator = TableFilterOperator,
> {
  /**
   * Effective filter value when the URL has no override for this definition.
   * The default drives queries but is omitted from the URL and does not count as active UI state.
   * Clearing an override restores this value.
   */
  defaultValue?: TableQueryStateFilterValue
  operators?: TOperator[]
  defaultOperator?: TOperator
  commitMode?: TableFilterCommitMode
  clearOnOperatorChange?: boolean
  reopenOnOperatorChange?: boolean
  /**
   * What the filter narrows. `rows` (default) matches every row against it. `query` only hands the
   * value to the source query, through its `filters`, so a client source can ask the server for a
   * different dataset (a period, a scope) while its rows are never matched against the rule.
   */
  applyTo?: 'rows' | 'query'
  /**
   * Remembers the last value in `localStorage`, per table key and filter key. It is restored when
   * the URL carries no value of its own, and forgotten once the filter returns to its default.
   */
  persist?: boolean
}

export interface TableFilterUiActionLabelsConfig {
  actions?: {
    clear?: TableTextValue
    apply?: TableTextValue
  }
}

export interface TableFilterDisplayConfig {
  location?: TableFilterDisplayLocationValue
  /** `false` hides the star: the filter can never be pinned to the bar as a favorite. */
  favorite?: boolean
  icon?: string
  order?: number
  group?: string
  triggerLabel?: TableTextValue
  panel?: {
    section?: string
    title?: TableTextValue
  }
}

export interface TableFilterPreviewConfig {
  mode?: TableFilterPreviewMode
  label?: TableTextValue
  empty?: TableTextValue
}

export interface TableTagFilterPreviewConfig extends TableFilterPreviewConfig {
  maxTags?: number
}

export interface TableNumberFilterPreviewConfig extends TableFilterPreviewConfig {
  formatter?: (value: number) => string
  rangeFormatter?: (value: { from?: number; to?: number }) => string
}

export interface TableDateFilterPreviewConfig extends TableFilterPreviewConfig {
  formatter?: (value: Date) => string
  rangeFormatter?: (value: { from?: Date; to?: Date }) => string
}

export interface TableTextFilterUiInputConfig {
  autofocus?: boolean
  highlight?: boolean
  fixed?: boolean
}

export interface TableTextFilterEditorConfig {
  placeholder?: TableTextValue
  inputType?: 'text' | 'search' | 'email' | 'url' | 'tel'
  leadingIcon?: string
  autocomplete?: 'on' | 'off' | string
  input?: TableTextFilterUiInputConfig
  operators?: Partial<
    Record<
      TableTextFilterOperator,
      {
        placeholder?: TableTextValue
      }
    >
  >
}

export type TableOptionFilterSelectionMode = 'auto' | 'single' | 'multiple'
export type TableOptionFilterPresentation = 'list' | 'tree'
export type TableOptionFilterTreeSelectable = 'all' | 'leaf-only'
export type TableOptionFilterTreeSearchMode = 'auto' | 'local' | 'remote'
export type TableOptionFilterTreeBranchSelection = 'off' | 'children'

export interface TableOptionFilterUiSelectionConfig {
  mode?: TableOptionFilterSelectionMode
  allowEmpty?: boolean
  max?: number
  /**
   * A « Select all » row above a multiple list. It ticks the options in view, so it follows the
   * search, and unticks them once they all are. The `source.none` entry is never part of it. A
   * paged remote list shows the row once every page is loaded, and `max` turns it off.
   */
  selectAll?: boolean
}

export interface TableOptionFilterUiTreeConfig {
  selectable?: TableOptionFilterTreeSelectable
  expandedByDefault?: boolean
  searchMode?: TableOptionFilterTreeSearchMode
  branchSelection?: TableOptionFilterTreeBranchSelection
}

export interface TableOptionFilterUiRowConfig {
  showCounts?: boolean
  selectedIcon?: string
  truncate?: boolean
  getIcon?: (entry: TableFilterOptionEntry) => string | undefined
  /**
   * Content after an option's label and before its count, such as an info button. List rows only
   * (not the tree presentation). It sits outside the row's label control, so it may be interactive:
   * call `stopPropagation()` in its click handler so the click does not also select the option.
   */
  renderTrailing?: (entry: TableFilterOptionEntry) => VNodeChild
}

export interface TableOptionFilterUiLabels {
  searchPlaceholder?: TableTextValue
  empty?: TableTextValue
  clear?: TableTextValue
  apply?: TableTextValue
}

export interface TableOptionFilterUiOperatorConfig {
  selection?: TableOptionFilterUiSelectionConfig
  row?: TableOptionFilterUiRowConfig
  labels?: TableOptionFilterUiLabels
}

export interface TableOptionFilterNoneConfig {
  /** Entry label, in the filter's own words: « Sans tag », « Sans responsable ». */
  label: TableTextValue
  /** Defaults to `i-lucide-circle-slash`. */
  icon?: string
  /** Field tested for emptiness when it differs from the filter key (a foreign key behind a label). */
  key?: string
}

export interface TableOptionFilterEditorConfig<
  TPresentation extends TableOptionFilterPresentation = TableOptionFilterPresentation,
> {
  searchable?: boolean
  closeOnSelect?: boolean
  presentation?: TPresentation
  tree?: TPresentation extends 'tree' ? TableOptionFilterUiTreeConfig : never
  selection?: TableOptionFilterUiSelectionConfig
  row?: TableOptionFilterUiRowConfig
  labels?: TableOptionFilterUiLabels
  operators?: Partial<Record<TableOptionFilterOperator, TableOptionFilterUiOperatorConfig>>
}

export interface TableBooleanFilterUiLabels {
  true?: TableTextValue
  false?: TableTextValue
  empty?: TableTextValue
  clear?: TableTextValue
  apply?: TableTextValue
}

export interface TableBooleanFilterUiIcons {
  true?: string
  false?: string
}

export interface TableBooleanFilterUiSelectionConfig {
  allowEmpty?: boolean
}

export interface TableBooleanFilterUiOperatorConfig {
  labels?: TableBooleanFilterUiLabels
  icons?: TableBooleanFilterUiIcons
  selection?: TableBooleanFilterUiSelectionConfig
}

export interface TableBooleanFilterEditorConfig {
  labels?: TableBooleanFilterUiLabels
  icons?: TableBooleanFilterUiIcons
  selection?: TableBooleanFilterUiSelectionConfig
  operators?: Partial<Record<TableBooleanFilterOperator, TableBooleanFilterUiOperatorConfig>>
}

export type TableNumberScalarDisplay = 'input' | 'slider' | 'input-slider'
export type TableNumberRangeDisplay = 'inputs' | 'slider' | 'inputs-slider'

export interface TableNumberFilterUiInputCommonConfig {
  hideStepper?: boolean
  disableWheelChange?: boolean
}

export interface TableNumberFilterUiSliderConfig {
  min?: number
  max?: number
  step?: number
  showTooltip?: boolean
}

export interface TableNumberFilterUiScalarInputConfig extends TableNumberFilterUiInputCommonConfig {
  placeholder?: TableTextValue
}

export interface TableNumberFilterUiRangeInputConfig extends TableNumberFilterUiInputCommonConfig {
  fromPlaceholder?: TableTextValue
  toPlaceholder?: TableTextValue
}

export interface TableNumberFilterUiScalarConfig {
  display?: TableNumberScalarDisplay
  input?: TableNumberFilterUiScalarInputConfig
  slider?: TableNumberFilterUiSliderConfig
}

export interface TableNumberFilterUiRangeConfig {
  display?: TableNumberRangeDisplay
  minGap?: number
  inputs?: TableNumberFilterUiRangeInputConfig
  slider?: TableNumberFilterUiSliderConfig
}

export interface TableNumberFilterUiScalarOperatorConfig {
  scalar?: TableNumberFilterUiScalarConfig
}

export interface TableNumberFilterUiRangeOperatorConfig {
  range?: TableNumberFilterUiRangeConfig
}

export interface TableNumberFilterUiOperators {
  is?: TableNumberFilterUiScalarOperatorConfig
  isNot?: TableNumberFilterUiScalarOperatorConfig
  gt?: TableNumberFilterUiScalarOperatorConfig
  gte?: TableNumberFilterUiScalarOperatorConfig
  lt?: TableNumberFilterUiScalarOperatorConfig
  lte?: TableNumberFilterUiScalarOperatorConfig
  between?: TableNumberFilterUiRangeOperatorConfig
}

export interface TableNumberFilterEditorConfig {
  min?: number
  max?: number
  step?: number
  formatOptions?: Intl.NumberFormatOptions
  scalar?: TableNumberFilterUiScalarConfig
  range?: TableNumberFilterUiRangeConfig
  operators?: TableNumberFilterUiOperators
}

export interface TableDateFilterPresetContext {
  now: Date
}

export interface TableDateFilterScalarPreset {
  label: TableTextValue
  description?: TableTextValue
  value: Date | ((context: TableDateFilterPresetContext) => Date)
  operators?: TableScalarDateFilterOperator[]
}

export interface TableDateFilterRangePreset {
  label: TableTextValue
  description?: TableTextValue
  value:
    | {
        from?: Date
        to?: Date
      }
    | ((context: TableDateFilterPresetContext) => {
        from?: Date
        to?: Date
      })
}

export type TableDateFilterResponsivePanels =
  | 1
  | 2
  | {
      mobile?: 1 | 2
      desktop?: 1 | 2
    }

export type TableDateScalarDisplay = 'calendar' | 'input' | 'input-calendar'
export type TableDateRangeDisplay = 'calendar' | 'inputs' | 'inputs-calendar'
export type TableDatePresetPlacement = 'top' | 'side'
export type TableDateInputGranularity = 'day' | 'hour' | 'minute' | 'second'

export interface TableDateFilterUiCalendarConfig {
  months?: TableDateFilterResponsivePanels
  pagedNavigation?: boolean
  fixedWeeks?: boolean
  min?: Date
  max?: Date
  maxRangeDays?: number
}

export interface TableDateFilterUiScalarInputConfig {
  placeholder?: TableTextValue
  granularity?: TableDateInputGranularity
  hideTimeZone?: boolean
  hourCycle?: 12 | 24
  fixed?: boolean
  highlight?: boolean
}

export interface TableDateFilterUiRangeInputConfig {
  fromPlaceholder?: TableTextValue
  toPlaceholder?: TableTextValue
  granularity?: TableDateInputGranularity
  hideTimeZone?: boolean
  hourCycle?: 12 | 24
  fixed?: boolean
  highlight?: boolean
}

export interface TableDateFilterUiScalarConfig {
  display?: TableDateScalarDisplay
  presets?: boolean | TableDateFilterScalarPreset[]
  input?: TableDateFilterUiScalarInputConfig
  calendar?: TableDateFilterUiCalendarConfig
}

export interface TableDateFilterUiRangeConfig {
  display?: TableDateRangeDisplay
  presets?: boolean | TableDateFilterRangePreset[]
  presetsPlacement?: TableDatePresetPlacement
  input?: TableDateFilterUiRangeInputConfig
  calendar?: TableDateFilterUiCalendarConfig
}

export interface TableDateFilterUiScalarOperatorConfig {
  scalar?: TableDateFilterUiScalarConfig
}

export interface TableDateFilterUiRangeOperatorConfig {
  range?: TableDateFilterUiRangeConfig
}

export interface TableDateFilterUiOperators {
  is?: TableDateFilterUiScalarOperatorConfig
  isNot?: TableDateFilterUiScalarOperatorConfig
  before?: TableDateFilterUiScalarOperatorConfig
  after?: TableDateFilterUiScalarOperatorConfig
  between?: TableDateFilterUiRangeOperatorConfig
}

export interface TableDateFilterEditorConfig {
  scalar?: TableDateFilterUiScalarConfig
  range?: TableDateFilterUiRangeConfig
  operators?: TableDateFilterUiOperators
}

export interface TableFilterUiActionLabelsResolved {
  clear: string
  apply: string
}

export interface TableFilterPreviewConfigResolved {
  mode: TableFilterPreviewMode
  label: string
  empty: string
}

export interface TableNumberFilterPreviewConfigResolved extends TableFilterPreviewConfigResolved {
  formatter?: (value: number) => string
  rangeFormatter?: (value: { from?: number; to?: number }) => string
}

export interface TableDateFilterPreviewConfigResolved extends TableFilterPreviewConfigResolved {
  formatter?: (value: Date) => string
  rangeFormatter?: (value: { from?: Date; to?: Date }) => string
}

export interface TableTagFilterPreviewConfigResolved extends TableFilterPreviewConfigResolved {
  maxTags: number
}

export interface TableResolvedFilterPresentation<TKey extends string = string> {
  key: TKey
  location: TableFilterDisplayLocation
  order: number
  group?: string
  panelSection?: string
  active: boolean
  visible: boolean
  /** The person starred it, and it sits in the bar for that reason (never on mobile). */
  favorite: boolean
  /** It can be starred: not pinned by its location or default, and not opted out. */
  starrable: boolean
}

export interface TableTextFilterUiResolved {
  commitMode: TableFilterCommitMode
  clearOnOperatorChange: boolean
  reopenOnOperatorChange: boolean
  actions: TableFilterUiActionLabelsResolved
  placeholder: string
  inputType: NonNullable<TableTextFilterEditorConfig['inputType']>
  leadingIcon: string
  autocomplete: NonNullable<TableTextFilterEditorConfig['autocomplete']>
  input: {
    autofocus: boolean
    highlight: boolean
    fixed: boolean
  }
  preview: TableFilterPreviewConfigResolved
}

export interface TableOptionFilterUiResolved {
  commitMode: TableFilterCommitMode
  clearOnOperatorChange: boolean
  reopenOnOperatorChange: boolean
  actions: TableFilterUiActionLabelsResolved
  searchable: boolean
  closeOnSelect: boolean
  presentation: TableOptionFilterPresentation
  tree: {
    selectable: TableOptionFilterTreeSelectable
    expandedByDefault: boolean
    searchMode: TableOptionFilterTreeSearchMode
    branchSelection: TableOptionFilterTreeBranchSelection
  }
  selection: {
    mode: 'single' | 'multiple'
    allowEmpty: boolean
    max: number | undefined
    selectAll: boolean
  }
  row: {
    showCounts: boolean
    selectedIcon: string
    truncate: boolean
    getIcon: ((entry: TableFilterOptionEntry) => string | undefined) | undefined
    renderTrailing: ((entry: TableFilterOptionEntry) => VNodeChild) | undefined
  }
  labels: {
    searchPlaceholder: string
    empty: string
  }
  preview: TableTagFilterPreviewConfigResolved
}

export interface TableBooleanFilterUiResolved {
  commitMode: TableFilterCommitMode
  clearOnOperatorChange: boolean
  reopenOnOperatorChange: boolean
  actions: TableFilterUiActionLabelsResolved
  labels: {
    true: string
    false: string
    empty: string
  }
  icons: {
    true: string | undefined
    false: string | undefined
  }
  selection: {
    allowEmpty: boolean
  }
  preview: TableTagFilterPreviewConfigResolved
}

export interface TableNumberFilterUiResolved {
  commitMode: TableFilterCommitMode
  clearOnOperatorChange: boolean
  reopenOnOperatorChange: boolean
  actions: TableFilterUiActionLabelsResolved
  min: number | undefined
  max: number | undefined
  step: number
  formatOptions: Intl.NumberFormatOptions | undefined
  preview: TableNumberFilterPreviewConfigResolved
  scalar: {
    display: TableNumberScalarDisplay
    input: {
      placeholder: string
      hideStepper: boolean
      disableWheelChange: boolean
    }
    slider: {
      min: number | undefined
      max: number | undefined
      step: number | undefined
      showTooltip: boolean
    }
    preview: TableNumberFilterPreviewConfigResolved
  }
  range: {
    display: TableNumberRangeDisplay
    minGap: number | undefined
    inputs: {
      fromPlaceholder: string
      toPlaceholder: string
      hideStepper: boolean
      disableWheelChange: boolean
    }
    slider: {
      min: number | undefined
      max: number | undefined
      step: number | undefined
      showTooltip: boolean
    }
    preview: TableNumberFilterPreviewConfigResolved
  }
}

export interface TableDateFilterUiResolved {
  commitMode: TableFilterCommitMode
  clearOnOperatorChange: boolean
  reopenOnOperatorChange: boolean
  actions: TableFilterUiActionLabelsResolved
  preview: TableDateFilterPreviewConfigResolved
  scalar: {
    display: TableDateScalarDisplay
    presets: boolean | TableDateFilterScalarPreset[] | undefined
    input: {
      placeholder: string
      granularity: TableDateInputGranularity
      hideTimeZone: boolean
      hourCycle: 12 | 24 | undefined
      fixed: boolean
      highlight: boolean
    }
    calendar: {
      months: TableDateFilterResponsivePanels | undefined
      pagedNavigation: boolean | undefined
      fixedWeeks: boolean
      min: Date | undefined
      max: Date | undefined
      maxRangeDays: number | undefined
    }
    preview: TableDateFilterPreviewConfigResolved
  }
  range: {
    display: TableDateRangeDisplay
    presets: boolean | TableDateFilterRangePreset[] | undefined
    presetsPlacement: TableDatePresetPlacement
    input: {
      fromPlaceholder: string
      toPlaceholder: string
      granularity: TableDateInputGranularity
      hideTimeZone: boolean
      hourCycle: 12 | 24 | undefined
      fixed: boolean
      highlight: boolean
    }
    calendar: {
      months: TableDateFilterResponsivePanels | undefined
      pagedNavigation: boolean | undefined
      fixedWeeks: boolean
      min: Date | undefined
      max: Date | undefined
      maxRangeDays: number | undefined
    }
    preview: TableDateFilterPreviewConfigResolved
  }
}

export interface TableFilterOptionValueEntry<TValue = TableFilterPrimitiveValue> {
  label: TableTextValue
  value: TValue
  icon?: string
  /** CSS color rendered as a dot before the label in tags and editors. */
  color?: string
  count?: number
  children?: readonly TableFilterOptionEntry<TValue>[]
}

export interface TableFilterOptionGroupEntry<TValue = TableFilterPrimitiveValue> {
  label: TableTextValue
  value?: undefined
  icon?: string
  color?: string
  count?: number
  children: readonly TableFilterOptionEntry<TValue>[]
}

export type TableFilterOptionEntry<TValue = TableFilterPrimitiveValue> =
  | TableFilterOptionValueEntry<TValue>
  | TableFilterOptionGroupEntry<TValue>

export type TableOptionEntryForPresentation<
  TValue = TableFilterPrimitiveValue,
  TPresentation extends TableOptionFilterPresentation = TableOptionFilterPresentation,
> = TPresentation extends 'tree'
  ? TableFilterOptionEntry<TValue>
  : TableFilterOptionValueEntry<TValue>

export interface TableFilterOptionQueryResultForPresentation<
  TValue = TableFilterPrimitiveValue,
  TPresentation extends TableOptionFilterPresentation = TableOptionFilterPresentation,
> {
  options: readonly TableOptionEntryForPresentation<TValue, TPresentation>[]
  nextCursor?: string | null
  total?: number
}

export interface TableResolvedFilterOptionEntry<TValue = TableFilterPrimitiveValue> {
  id: string
  label: string
  value?: TValue
  icon?: string
  color?: string
  count?: number
  selected: boolean
  children: TableResolvedFilterOptionEntry<TValue>[]
}

export interface TableVisibleFilterOptionEntry<TValue = TableFilterPrimitiveValue> {
  id: string
  label: string
  value?: TValue
  icon?: string
  color?: string
  count?: number
  selected: boolean
  depth: number
  expandable: boolean
  selectable: boolean
  branchSelectable: boolean
}

export interface TableFilterOptionQueryContext {
  search?: string
  limit?: number
  cursor?: string | null
}

export type TableFilterOptionQueryResult<TValue = TableFilterPrimitiveValue> =
  TableFilterOptionQueryResultForPresentation<TValue, TableOptionFilterPresentation>

/** Page requested from a remote option filter source. */
export interface TableFilterRemoteOptionsRequest {
  /** Current debounced search term. Empty when the editor lists unfiltered options. */
  search: string
  /** Requested page: `index` (1-based) for page pagination, `cursor` for cursor pagination. */
  page: RemoteOptionsPageRequest
}

/** Selected values a remote option filter needs options for. */
export interface TableFilterRemoteSelectedRequest<TValue = TableFilterPrimitiveValue> {
  /** Committed filter values that the options loaded so far do not contain. */
  values: readonly TValue[]
}

/**
 * Remote option source loaded page by page, following the form engine's remote options:
 * server-side search, page or cursor pagination loaded ahead of the scroll, and options for
 * selected values the loaded pages do not contain (for example values restored from the URL).
 */
export interface TableFilterRemoteOptions<
  TValue = TableFilterPrimitiveValue,
  TPresentation extends TableOptionFilterPresentation = TableOptionFilterPresentation,
> {
  /** Query definition of one page of options for the current search term. */
  load: (
    request: TableFilterRemoteOptionsRequest,
  ) => TableQueryDefinition<
    RemoteOptionsResult<TableOptionEntryForPresentation<TValue, TPresentation>>
  >
  /**
   * Query definition resolving the options of selected values the loaded pages do not contain, so
   * tags and editors show their labels. Without it, such values show as their raw value.
   */
  resolveSelected?: {
    bivarianceHack(
      request: TableFilterRemoteSelectedRequest<TValue>,
    ): TableQueryDefinition<readonly TableOptionEntryForPresentation<TValue, TPresentation>[]>
  }['bivarianceHack']
  /** Identity of a selected lookup for reusable loaders with changing external scope. */
  selectedQueryKeyFor?: {
    bivarianceHack(request: { values: readonly TValue[] }): QueryKey
  }['bivarianceHack']
  /**
   * Page size, and how far before the list end the next page loads. Defaults to
   * `{ type: 'page', size: 25 }` with the next page requested three viewport heights ahead.
   */
  pagination?: RemoteOptionsPagination
  /** Search debounce (default 250 ms) and minimum term length (default 0). */
  search?: RemoteOptionsSearch
}

export type TableFilterFacetMode = boolean | 'exclude-self' | 'include-self'

export interface TableFilterFacetQueryContext<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> {
  table: Omit<TableFacetsContext<TRow, TContext, TKey>, 'facets'>
  facets: TableFacetRequestDescriptor<TKey>[]
}

export interface TableFilterFacetConfig<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> {
  mode?: 'exclude-self' | 'include-self'
  limit?: number
  query?: {
    bivarianceHack(
      context: TableFilterFacetQueryContext<TRow, TContext, TKey>,
    ): TableQueryDefinition<TableFacetExecutionResult<TKey>>
  }['bivarianceHack']
}

export type TableFilterFacetSpec<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> = TableFilterFacetMode | TableFilterFacetConfig<TRow, TContext, TKey>

export interface TableStaticFilterRule<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> {
  key: TKey
  operator: TableFilterOperator
  value: TableQueryStateFilterValue | ((context: TContext) => TableQueryStateFilterValue)
}

export interface TableResolvedFilterCondition<TKey extends string = string, TValue = unknown> {
  type: 'condition'
  key: TKey
  operator: TableFilterOperator
  value: TValue
}

export interface TableResolvedFilterGroup<TKey extends string = string> {
  type: 'group'
  combinator: 'and' | 'or'
  children: TableResolvedFilterNode<TKey>[]
}

export type TableResolvedFilterNode<TKey extends string = string> =
  | TableResolvedFilterCondition<TKey>
  | TableResolvedFilterGroup<TKey>

export type TableStaticFilterNode<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> = TableStaticFilterRule<TRow, TContext, TKey> | TableResolvedFilterGroup<TKey>

export interface TableFilterResolveContext<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> {
  rule: TableQueryStateFilterRule<TKey, TableFilterOperator, TableQueryStateFilterValue>
  definition: TableUiFilterDefinition<TRow, TContext, TKey>
  context?: TContext
}

export type TableFilterResolveResult<
  TKey extends string = string,
> = TableResolvedFilterNode<TKey> | null

interface TableFilterDefinitionBase<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
  TValue = unknown,
  TOperator extends TableFilterOperator = TableFilterOperator,
> {
  key: TKey
  label: TableTextValue | (() => RenderableType)
  behavior?: TableFilterBehaviorCommon<TOperator> & {
    defaultValue?: TValue
  }
  display?: TableFilterDisplayConfig
  /**
   * The layouts that show this filter. Elsewhere it is hidden and does not narrow the rows, and its
   * value waits for the reader to come back. Every layout by default, except that a board hides the
   * filter on its own `groupBy` field: its columns already say it, and its value still picks which
   * ones are open. Name `board` to show it there.
   */
  layouts?: readonly TableLayout[]
  preview?: TableFilterPreviewConfig
  actions?: TableFilterUiActionLabelsConfig['actions']
  resolve?: {
    bivarianceHack(
      params: TableFilterResolveContext<TRow, TContext, TKey>,
    ): TableFilterResolveResult<string>
  }['bivarianceHack']
}

export interface TableTextFilterDefinition<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> extends TableFilterDefinitionBase<TRow, TContext, TKey, string, TableTextFilterOperator> {
  kind: 'text'
  editor?: TableTextFilterEditorConfig
}

export interface TableOptionFilterDefinition<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
  TValue = TableFilterPrimitiveValue,
  TPresentation extends TableOptionFilterPresentation = TableOptionFilterPresentation,
> extends TableFilterDefinitionBase<TRow, TContext, TKey, TValue[], TableOptionFilterOperator> {
  kind: 'option'
  source?: {
    options?: readonly TableOptionEntryForPresentation<TValue, TPresentation>[]
    /** Loads the whole option list in one query. For large lists, prefer `remote`. */
    query?: (
      context: TableFilterOptionQueryContext,
    ) => TableQueryDefinition<
      | TableOptionEntryForPresentation<TValue, TPresentation>[]
      | TableFilterOptionQueryResultForPresentation<TValue, TPresentation>
    >
    /**
     * Loads options page by page with server-side search, as the editor scrolls. Takes precedence
     * over `options` and `query`.
     */
    remote?: TableFilterRemoteOptions<TValue, TPresentation>
    facet?: TableFilterFacetSpec<TRow, TContext, TKey>
    /**
     * Labels the values a facet lists when `options` is not set, such as provider statuses stored
     * as `Approved` or `Security compromised`. The facet still decides which values show, with their
     * counts; a value it returns `undefined` for shows as stored. Tags and previews of a committed
     * value read the same label.
     *
     * @example
     * ```ts
     * source: {
     *   facet: true,
     *   label: (value) => ({ Approved: 'Validé', Done: 'Terminé' })[String(value)],
     * }
     * ```
     */
    label?: {
      bivarianceHack(value: TValue): TableTextValue | undefined
    }['bivarianceHack']
    sort?: 'alpha' | 'count'
    /**
     * Adds a first « none » entry that matches rows where the field is empty, OR-ed with the picked
     * values. Off when omitted.
     */
    none?: TableOptionFilterNoneConfig
  }
  editor?: TableOptionFilterEditorConfig<TPresentation>
}

export interface TableBooleanFilterDefinition<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> extends TableFilterDefinitionBase<TRow, TContext, TKey, boolean, TableBooleanFilterOperator> {
  kind: 'boolean'
  source?: {
    facet?: TableFilterFacetSpec<TRow, TContext, TKey>
  }
  editor?: TableBooleanFilterEditorConfig
}

export interface TableNumberFilterDefinition<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> extends TableFilterDefinitionBase<
  TRow,
  TContext,
  TKey,
  number | { min?: number; max?: number },
  TableNumberFilterOperator
> {
  kind: 'number'
  editor?: TableNumberFilterEditorConfig
  preview?: TableNumberFilterPreviewConfig
}

export interface TableDateFilterDefinition<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> extends TableFilterDefinitionBase<
  TRow,
  TContext,
  TKey,
  Date | { from?: Date; to?: Date },
  TableDateFilterOperator
> {
  kind: 'date'
  editor?: TableDateFilterEditorConfig
  preview?: TableDateFilterPreviewConfig
}

export type TableUiFilterDefinition<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> =
  | TableTextFilterDefinition<TRow, TContext, TKey>
  | TableOptionFilterDefinition<
      TRow,
      TContext,
      TKey,
      TableFilterPrimitiveValue,
      TableOptionFilterPresentation
    >
  | TableBooleanFilterDefinition<TRow, TContext, TKey>
  | TableNumberFilterDefinition<TRow, TContext, TKey>
  | TableDateFilterDefinition<TRow, TContext, TKey>

export type TableTextFilterOptions<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> = Omit<TableTextFilterDefinition<TRow, TContext, TKey>, 'key' | 'kind'>

export type TableOptionFilterOptions<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
  TValue = TableFilterPrimitiveValue,
  TPresentation extends TableOptionFilterPresentation = TableOptionFilterPresentation,
> = Omit<TableOptionFilterDefinition<TRow, TContext, TKey, TValue, TPresentation>, 'key' | 'kind'>

export type TableBooleanFilterOptions<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> = Omit<TableBooleanFilterDefinition<TRow, TContext, TKey>, 'key' | 'kind'>

export type TableNumberFilterOptions<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> = Omit<TableNumberFilterDefinition<TRow, TContext, TKey>, 'key' | 'kind'>

export type TableDateFilterOptions<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> = Omit<TableDateFilterDefinition<TRow, TContext, TKey>, 'key' | 'kind'>

/** What marks a filter as a scope of the source query rather than of the rows. */
export type TableQueryFilterScope = { behavior: { applyTo: 'query' } }

/**
 * Builds filters that scope the source query (`behavior.applyTo: 'query'`). Their key names a query
 * parameter, so it does not have to be a row field.
 */
export interface TableQueryFilterBuilder<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
> {
  text<TKey extends string>(
    key: TKey,
    options: TableTextFilterOptions<TRow, TContext, TKey>,
  ): TableTextFilterDefinition<TRow, TContext, TKey> & TableQueryFilterScope
  option<
    TKey extends string,
    TValue extends TableFilterPrimitiveValue,
    TPresentation extends TableOptionFilterPresentation = TableOptionFilterPresentation,
  >(
    key: TKey,
    options: TableOptionFilterOptions<TRow, TContext, TKey, TValue, TPresentation>,
  ): TableOptionFilterDefinition<TRow, TContext, TKey, TValue, TPresentation> &
    TableQueryFilterScope
  boolean<TKey extends string>(
    key: TKey,
    options: TableBooleanFilterOptions<TRow, TContext, TKey>,
  ): TableBooleanFilterDefinition<TRow, TContext, TKey> & TableQueryFilterScope
  number<TKey extends string>(
    key: TKey,
    options: TableNumberFilterOptions<TRow, TContext, TKey>,
  ): TableNumberFilterDefinition<TRow, TContext, TKey> & TableQueryFilterScope
  date<TKey extends string>(
    key: TKey,
    options: TableDateFilterOptions<TRow, TContext, TKey>,
  ): TableDateFilterDefinition<TRow, TContext, TKey> & TableQueryFilterScope
}

export interface TableFilterBuilder<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
> {
  text<TKey extends TableKnownFieldPath<TRow>>(
    key: TKey,
    options: TableTextFilterOptions<TRow, TContext, TKey>,
  ): TableTextFilterDefinition<TRow, TContext, TKey>
  option<
    TKey extends TableKnownFieldPath<TRow>,
    TValue extends TableFilterPrimitiveValue,
    TPresentation extends TableOptionFilterPresentation = TableOptionFilterPresentation,
  >(
    key: TKey,
    options: TableOptionFilterOptions<TRow, TContext, TKey, TValue, TPresentation>,
  ): TableOptionFilterDefinition<TRow, TContext, TKey, TValue, TPresentation>
  boolean<TKey extends TableKnownFieldPath<TRow>>(
    key: TKey,
    options: TableBooleanFilterOptions<TRow, TContext, TKey>,
  ): TableBooleanFilterDefinition<TRow, TContext, TKey>
  number<TKey extends TableKnownFieldPath<TRow>>(
    key: TKey,
    options: TableNumberFilterOptions<TRow, TContext, TKey>,
  ): TableNumberFilterDefinition<TRow, TContext, TKey>
  date<TKey extends TableKnownFieldPath<TRow>>(
    key: TKey,
    options: TableDateFilterOptions<TRow, TContext, TKey>,
  ): TableDateFilterDefinition<TRow, TContext, TKey>
  /** Filters that scope the source query instead of the rows. See `TableQueryFilterBuilder`. */
  query: TableQueryFilterBuilder<TRow, TContext>
}

/**
 * One filter of a table: a row filter keyed by a row field, or a query filter built with
 * `filter.query` and keyed by any query parameter.
 */
export type TableUiFilterCollectionItem<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> =
  | TableUiFilterDefinition<TRow, TContext, TKey>
  | (TableUiFilterDefinition<TRow, TContext, string> & TableQueryFilterScope)

export type TableUiFilterCollection<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> =
  | TableUiFilterCollectionItem<TRow, TContext, TKey>[]
  | ((
      filter: TableFilterBuilder<TRow, TContext>,
    ) => TableUiFilterCollectionItem<TRow, TContext, TKey>[])

export interface TableFiltersSchema<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TKey extends string = TableKnownFieldPath<TRow>,
> {
  search?: TableSearchFilter<TRow>
  static?: TableStaticFilterNode<TRow, TContext, TKey>[]
  ui?: TableUiFilterCollection<TRow, TContext, TKey>
}
