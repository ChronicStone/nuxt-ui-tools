import { useUiToolsLocale } from '#ui-tools/i18n'

import type { RowCountFormatOptions } from '../types'
import { formatRowCount } from '../utils/row-count'

/**
 * `formatRowCount` bound to the current locale: `10,000+` when capped, `~10,000` when estimated.
 * Pagination state carries the flags, so a header badge reads the same as the table footer.
 *
 * @example
 * ```ts
 * const formatCount = useRowCountFormat()
 * const label = computed(() => {
 *   const state = tableApi.pagination.state.value
 *   return formatCount(state.totalCount ?? state.loadedCount, state)
 * })
 * ```
 */
export function useRowCountFormat() {
  const { locale } = useUiToolsLocale()

  return (value: number, options?: RowCountFormatOptions) =>
    formatRowCount(value, options, locale.value)
}
