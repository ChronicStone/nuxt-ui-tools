import type { GenericObject, TableCountMode } from './utils'

/** What the table knows of the number of rows that match, as the last page reported it. */
export interface TableCountState {
  /** Rows that match: the total, a floor when capped, an estimate, or `null` when not counted. */
  rowCount: number | null
  /** How `rowCount` was counted. */
  count: TableCountMode
  /** Whether `rowCount` is the true total: `exact` counts, and `capped` counts under the cap. */
  exact: boolean
  /** Whether the server reported a next page; `null` when it did not say. */
  hasNextPage: boolean | null
}

export interface TableExternalState<TRow = GenericObject> extends TableCountState {
  rows: TRow[]
}

/** How a row count reads, from what the source reported. */
export interface TableRowCountFlags {
  /** How the last page counted its rows. */
  countMode: TableCountMode
  /** The server stopped counting at its cap: more rows match than the count (`10,000+`). */
  isCapped: boolean
  /** The count is an estimate (`~10,000`). */
  isEstimated: boolean
  /** The count is the true total: `exact`, or `capped` under the cap. */
  isExact: boolean
}

/** What `formatRowCount` needs to know to mark a count: pagination state fits as is. */
export interface RowCountFormatOptions {
  /** Shows the count as a floor: `10,000+`. */
  isCapped?: boolean
  /** Shows the count as an estimate: `~10,000`. */
  isEstimated?: boolean
}
