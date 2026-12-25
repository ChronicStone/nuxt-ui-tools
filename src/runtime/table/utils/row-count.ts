import { en, translateUiToolsMessage } from '#ui-tools/i18n'
import type { UiToolsLocale } from '#ui-tools/i18n'

import { isBoolean, isNumber, isObject } from '../../shared/utils/predicate'
import type {
  RowCountFormatOptions,
  TableCountMode,
  TableCountState,
  TableRowCountFlags,
} from '../types'

const COUNT_MODES: readonly TableCountMode[] = ['none', 'exact', 'capped', 'estimated']

/** Count of a source that holds every row (client sources, plain row lists): exact. */
export function exactTableCountState(rowCount: number): TableCountState {
  return { count: 'exact', exact: true, hasNextPage: null, rowCount }
}

/**
 * Reads the count a page reports (`pageInfo`, or a `{ rowCount }` result) into one shape.
 *
 * Backends written before count modes send only `rowCount`: a number reads as `exact`, `null` as
 * `none`. A `capped` count without `exact` reads as not exact, so the table never claims a total
 * the server did not vouch for.
 */
export function readTableCountState(info: unknown): TableCountState {
  const value = isObject(info) ? info : {}
  const rowCount = isNumber(value.rowCount) ? value.rowCount : null
  const reported = COUNT_MODES.find((mode) => mode === value.count)
  const count: TableCountMode =
    rowCount === null ? 'none' : !reported || reported === 'none' ? 'exact' : reported

  return {
    count,
    exact: count === 'exact' || (count === 'capped' && value.exact === true),
    hasNextPage: isBoolean(value.hasNextPage) ? value.hasNextPage : null,
    rowCount,
  }
}

export function resolveTableRowCountFlags(
  state: Pick<TableCountState, 'count' | 'exact'>,
): TableRowCountFlags {
  return {
    countMode: state.count,
    isCapped: state.count === 'capped' && !state.exact,
    isEstimated: state.count === 'estimated',
    isExact: state.exact,
  }
}

/**
 * Formats a row count in the locale, marked as a floor (`10,000+`) when capped or an estimate
 * (`~10,000`) when estimated. Inside components, `useRowCountFormat()` binds the current locale.
 *
 * @example
 * ```ts
 * formatRowCount(10000, { isCapped: true }) // '10,000+'
 * formatRowCount(8500000, tableApi.pagination.state.value, fr) // 'env. 8 500 000'
 * ```
 */
export function formatRowCount(
  value: number,
  options: RowCountFormatOptions = {},
  locale: UiToolsLocale = en,
): string {
  const count = formatNumber(value, locale.code)
  if (options.isCapped) return translateUiToolsMessage('table.count.capped', { count }, locale)
  if (options.isEstimated)
    return translateUiToolsMessage('table.count.estimated', { count }, locale)
  return count
}

/** `pt_BR` and other non-BCP 47 codes make `Intl.NumberFormat` throw: retry with a dash, then English. */
function formatNumber(value: number, code: string) {
  for (const candidate of [code, code.replace('_', '-')]) {
    try {
      return new Intl.NumberFormat(candidate).format(value)
    } catch {}
  }
  return new Intl.NumberFormat('en').format(value)
}
