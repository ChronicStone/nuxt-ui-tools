import { isBoolean, isNullish, isNumber, isString } from '../../../shared/utils/predicate'
import { TABLE_FILTER_NONE_VALUE } from '../../constants/query-state'
import type {
  GenericObject,
  TableBoardColumn,
  TableBoardValue,
  TableFilterState,
  TableQueryStateFilterRule,
  TableResolvedFilterGroup,
  TableResolvedFilterNode,
  TableRuntimeRecord,
  TableSchemaView,
} from '../../types'
import { filterClientRows } from '../client-query'
import { createResolvedFilterState } from '../resolved-filters'
import { getTableRowValue } from '../rows'

/** Identifies a column in state, storage and the DOM: its value as text, `~none` for « no value ». */
export function tableBoardColumnKey(value: unknown): string {
  return isNullish(value) || value === '' ? TABLE_FILTER_NONE_VALUE : String(value)
}

/** The column a row belongs to. */
export function tableBoardKeyOfRow(row: GenericObject, groupBy: string): string {
  return tableBoardColumnKey(getTableRowValue({ path: groupBy, row }))
}

export function resolveTableBoardColumns(options: {
  schema: TableSchemaView
  context: TableRuntimeRecord
}): readonly TableBoardColumn[] {
  const columns = options.schema.board?.columns ?? []
  return typeof columns === 'function' ? columns({ context: options.context }) : columns
}

/**
 * Splits the reader's filters between the board and its source. A filter on the `groupBy` field
 * says which columns to read, so it becomes a choice of columns and leaves the requests: asking
 * the « Signed » column for signed rows that are also drafts would only return nothing.
 */
export function splitTableBoardFilters(options: {
  schema: TableSchemaView
  filters: TableFilterState
  context: TableRuntimeRecord
}): { source: TableFilterState; showsColumn: (value: TableBoardValue) => boolean } {
  const groupBy = options.schema.board?.groupBy
  const definitions = options.schema.filters?.ui ?? []
  const columnGroups: TableResolvedFilterGroup<string>[] = []
  const ui = options.filters.ui.filter((rule) => {
    if (rule.key !== groupBy) return true
    const group = createResolvedFilterState({
      context: options.context,
      definitions,
      filters: { search: '', ui: [rule] },
    })
    /* A filter that resolves to conditions on other fields says nothing about columns. */
    if (!group.children.every((node) => readsOnlyField(node, groupBy))) return true
    columnGroups.push(group)
    return false
  })

  return {
    showsColumn: (value) =>
      columnGroups.every(
        (filters) =>
          filterClientRows({
            filters,
            rows: [nestValue(groupBy ?? '', value)],
            search: { fields: [], value: '' },
          }).length > 0,
      ),
    source: columnGroups.length ? { ...options.filters, ui } : options.filters,
  }
}

/**
 * The reader's filters once they let one more column in: its value joins the ones they picked, or
 * leaves the ones they ruled out. A filter that cannot say so is lifted.
 */
export function openTableBoardFilters(options: {
  schema: TableSchemaView
  filters: TableFilterState
  context: TableRuntimeRecord
  value: TableBoardValue
}): TableFilterState {
  const groupBy = options.schema.board?.groupBy
  const added = isNullish(options.value) ? TABLE_FILTER_NONE_VALUE : options.value
  const withRule = (change: (rule: TableQueryStateFilterRule) => TableQueryStateFilterRule[]) => ({
    ...options.filters,
    ui: options.filters.ui.flatMap((rule) => (rule.key === groupBy ? change(rule) : [rule])),
  })
  const valuesOf = (rule: TableQueryStateFilterRule) =>
    (Array.isArray(rule.value) ? rule.value : [rule.value]).filter(isFilterValue)

  const attempts = [
    withRule((rule) =>
      Array.isArray(rule.value) ? [{ ...rule, value: [...valuesOf(rule), added] }] : [rule],
    ),
    withRule((rule) => {
      const value = valuesOf(rule).filter((entry) => String(entry) !== String(added))
      return value.length ? [{ ...rule, value }] : []
    }),
  ]
  const lets = (filters: TableFilterState) =>
    splitTableBoardFilters({ ...options, filters }).showsColumn(options.value)
  return attempts.find(lets) ?? withRule(() => [])
}

/** The condition that narrows the table's source to one column. */
export function withTableBoardColumnFilter(options: {
  filters: TableResolvedFilterGroup<string>
  groupBy: string
  value: TableBoardValue
}): TableResolvedFilterGroup<string> {
  const column: TableResolvedFilterNode<string> =
    options.value === null
      ? { key: options.groupBy, operator: 'isEmpty', type: 'condition', value: null }
      : { key: options.groupBy, operator: 'is', type: 'condition', value: options.value }
  return { ...options.filters, children: [...options.filters.children, column] }
}

export function tableBoardStorageKey(tableKey: string) {
  return `nuxt-ui-tools:table-board:${tableKey}`
}

function isFilterValue(value: unknown): value is string | number | boolean {
  return isString(value) || isNumber(value) || isBoolean(value)
}

function readsOnlyField(node: TableResolvedFilterNode<string>, field: string): boolean {
  return node.type === 'group'
    ? node.children.every((child) => readsOnlyField(child, field))
    : node.key === field
}

/** `nestValue('stage.id', 3)` → `{ stage: { id: 3 } }`: a row holding only the column's value. */
function nestValue(path: string, value: TableBoardValue): GenericObject {
  const [head = '', ...rest] = path.split('.')
  return { [head]: rest.length ? nestValue(rest.join('.'), value) : value }
}
