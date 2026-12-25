import type { DisplayBlockBase, DisplayChip, DisplayContent } from '../shared'

export type DisplayDiffSlot =
  | 'root'
  | 'title'
  | 'item'
  | 'label'
  | 'values'
  | 'before'
  | 'after'
  | 'arrow'
  | 'note'
  | 'unchanged'
  | 'frame'
  | 'table'
  | 'headCell'
  | 'cell'
  | 'lines'
  | 'line'
  | 'lineSign'
  | 'lineText'

export interface DisplayDiffItem {
  label: DisplayContent
  before?: DisplayContent
  after?: DisplayContent
  /** Defaults to `true`. Unchanged rows are dimmed in `columns`, and hidden in `inline` unless `showUnchanged`. */
  changed?: boolean
  note?: DisplayChip
}

/** One line of a text compared line by line. */
export interface DisplayDiffLine {
  /** Defaults to `same`. */
  kind?: 'added' | 'removed' | 'same'
  text: DisplayContent
}

export interface DisplayDiffProps extends DisplayBlockBase<DisplayDiffSlot> {
  /**
   * `inline` strikes the old value before the new one, `columns` sets them side by side, and
   * `lines` shows a text line by line, removed lines struck and added lines marked. Defaults to
   * `inline`.
   */
  variant?: 'inline' | 'columns' | 'lines'
  title?: DisplayContent
  /** `columns` headings: the field, the old value, the new value. Default to localized words. */
  columns?: readonly [DisplayContent, DisplayContent, DisplayContent]
  /** The compared fields of `inline` and `columns`. */
  items?: readonly DisplayDiffItem[]
  /** The text of `lines`. */
  lines?: readonly DisplayDiffLine[]
  /** `inline`: also lists unchanged items, with their value as is. Defaults to `false`. */
  showUnchanged?: boolean
}
