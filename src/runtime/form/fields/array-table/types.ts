import type { FormContainerFieldBase } from '../../types/field-base'
import type { FormArrayListField, FormArrayListProps } from '../array-list/types'

export interface FormArrayTableProps extends FormArrayListProps {
  minWidth?: number | string
  /** Where the drag handle sits: its own first column (`start`) or with the row actions (`end`, default). */
  handle?: 'start' | 'end'
  /** How many leading columns stay in view while the table scrolls sideways; the handle column counts. */
  stickyStart?: number
}

export interface FormArrayTableField<TContext = NonNullable<unknown>, TDeps = NonNullable<unknown>>
  extends
    Omit<FormArrayListField<TContext, TDeps>, 'type' | 'props'>,
    Pick<
      FormContainerFieldBase<'array-table', TContext, TDeps, FormArrayTableProps>,
      'type' | 'props'
    > {}

export type ArrayTableFieldOutput<TChildren> = readonly TChildren[]
