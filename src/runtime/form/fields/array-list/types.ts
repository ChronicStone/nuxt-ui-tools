import type { FormValue } from '../../types'
import type { FormContainerFieldBase } from '../../types/field-base'
import type { FormMaybePromise, FormObject, FormText } from '../../types/utils'

export interface FormArrayVirtualFields {
  [key: string]: (index: number) => FormValue
}

export interface FormArrayActionParams<
  TContext = NonNullable<unknown>,
  TDeps = NonNullable<unknown>,
> {
  index: number
  item: FormObject
  items: readonly FormObject[]
  ctx: TContext
  deps: TDeps
  getValue: (key: string) => FormValue
  setValue: (key: string, value: FormValue) => void
  getOptions: (key: string) => readonly FormValue[]
}

export interface FormArrayCustomAction<
  TContext = NonNullable<unknown>,
  TDeps = NonNullable<unknown>,
> {
  label: FormText
  icon?: string
  condition?: (params: FormArrayActionParams<TContext, TDeps>) => boolean
  action: (params: FormArrayActionParams<TContext, TDeps>) => FormMaybePromise<void>
}

export type FormArrayActionCondition<
  TContext = NonNullable<unknown>,
  TDeps = NonNullable<unknown>,
> = boolean | ((params: FormArrayActionParams<TContext, TDeps>) => boolean)

export interface FormArrayBaseAction<
  TContext = NonNullable<unknown>,
  TDeps = NonNullable<unknown>,
> {
  label?: FormText
  icon?: string
  condition?: FormArrayActionCondition<TContext, TDeps>
  /**
   * Delete only: whether removing this item asks first. Wins over the field's `confirmDelete`,
   * whose text, when it is text, stays the question.
   */
  confirm?: FormArrayActionCondition<TContext, TDeps>
}

export type FormArrayAction<TContext = NonNullable<unknown>, TDeps = NonNullable<unknown>> =
  | FormArrayActionCondition<TContext, TDeps>
  | FormArrayBaseAction<TContext, TDeps>

export interface FormArrayFieldActions<
  TContext = NonNullable<unknown>,
  TDeps = NonNullable<unknown>,
> {
  addItem?: FormArrayAction<TContext, TDeps>
  deleteItem?: FormArrayAction<TContext, TDeps>
  custom?: readonly FormArrayCustomAction<TContext, TDeps>[]
}

export interface FormArrayListProps {
  compact?: boolean
  /** Enables drag-to-reorder. Defaults to `true`. */
  draggable?: boolean
}

export interface FormArrayListField<
  TContext = NonNullable<unknown>,
  TDeps = NonNullable<unknown>,
> extends FormContainerFieldBase<'array-list', TContext, TDeps, FormArrayListProps> {
  addItemLabel?: FormText
  emptyLabel?: FormText
  /** One line under the empty label: why the list matters (array tables). */
  emptyDescription?: FormText
  /** Icon of the empty state, e.g. the section's (array tables). */
  emptyIcon?: string
  itemLabel?: FormText
  confirmDelete?: boolean | FormText
  headerTemplate?: (item: FormObject, index: number, deps: TDeps) => FormText
  transformOnCreate?: (item: FormObject, index: number, deps: TDeps) => FormObject
  virtualFields?: FormArrayVirtualFields
  extraProperties?: boolean
  actions?: FormArrayFieldActions<TContext, TDeps>
}

export type ArrayListFieldOutput<TChildren> = readonly TChildren[]
