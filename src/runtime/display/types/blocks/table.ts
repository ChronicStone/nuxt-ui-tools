import type {
  DisplayBlockBase,
  DisplayContent,
  DisplayRevealable,
  DisplaySurface,
  DisplayTone,
} from '../shared'

export type DisplayTableSlot =
  | 'root'
  | 'scroller'
  | 'table'
  | 'head'
  | 'headCell'
  | 'row'
  | 'groupRow'
  | 'groupCell'
  | 'groupLabel'
  | 'groupCount'
  | 'cell'
  | 'foot'
  | 'footCell'
  | 'meta'
  | 'empty'
  | 'more'

export interface DisplayTableColumn {
  key: string
  label: DisplayContent
  /** Tabular figures aligned to the end. */
  numeric?: boolean
  /** Defaults to `end` for numeric columns, `start` otherwise. */
  align?: 'start' | 'center' | 'end'
  /** CSS width, such as `8rem` or `30%`. */
  width?: string
  mono?: boolean
}

export type DisplayTableRow = Readonly<Record<string, DisplayContent>>

/** A labelled run of rows, such as « Éligibles » and « Exclus » in a recap. */
export interface DisplayTableGroup {
  label: DisplayContent
  /** Colours the group's mark. */
  tone?: DisplayTone
  rows: readonly DisplayTableRow[]
}

export interface DisplayTableProps extends DisplayBlockBase<DisplayTableSlot>, DisplayRevealable {
  columns: readonly DisplayTableColumn[]
  /** Defaults to none; ignored when `groups` is set. */
  rows?: readonly DisplayTableRow[]
  /** Rows split under group headings, each with its row count. All rows show. */
  groups?: readonly DisplayTableGroup[]
  /** Totals or averages pinned under the rows. */
  footer?: DisplayTableRow
  /** Line under the table, at the start. */
  caption?: DisplayContent
  /** Line under the table, at the end. */
  note?: DisplayContent
  /** Scrolls the rows past this height, with the header and footer pinned (px or CSS length). */
  maxHeight?: number | string
  /** Defaults to `bordered`. */
  surface?: DisplaySurface
}
