import type { FormValue } from './'
import type { FormFieldApi } from './api'
import type { FormDependencies, FormFieldCallback } from './callbacks'
import type { FormField } from './field'
import type { FormContainerLayout, FormItemLayout } from './layout'
import type { FormTransformConfig } from './transform'
import type { FormDynamic, FormMaybePromise, FormObject, FormRenderable, FormText } from './utils'
import type { FormValidationConfig, FormValidatorsConfig } from './validation'

/**
 * Field kinds targeted by the current form runtime plan.
 */
export type FormFieldType =
  | 'text'
  | 'password'
  | 'textarea'
  | 'number'
  | 'auto-complete'
  | 'checkbox'
  | 'switch'
  | 'switch-group'
  | 'radio'
  | 'radio-card'
  | 'checkbox-group'
  | 'checkbox-card'
  | 'select'
  | 'date'
  | 'datetime'
  | 'daterange'
  | 'monthrange'
  | 'datetimerange'
  | 'month'
  | 'year'
  | 'time'
  | 'phone-number'
  | 'hidden'
  | 'info'
  | 'divider'
  | 'section'
  | 'input-group'
  | 'tabs'
  | 'object'
  | 'custom-component'
  | 'file'
  | 'upload'
  | 'array-list'
  | 'array-table'
  | 'array-tabs'
  | 'array-variant'
  | 'array-collapse'
  | 'array-primitive'
  | 'tree-select'
  | 'cascader'
  | 'tree'
  | 'group'
  | 'matrix'
  | 'slider'
  | 'color-picker'
  | 'one-time-code'
  | 'tag'
  | 'rating'
  | 'segmented'
  | 'button'
  | 'card'
  | 'column'

export type FormFieldDescriptionDisplay = 'inline' | 'tooltip' | 'modal'

export interface FormFieldDescription {
  text: FormText
  display?: FormFieldDescriptionDisplay
  title?: FormText
}

/**
 * Common stateful field properties.
 */
export type FormFieldProps<
  TProps = FormObject,
  TContext = NonNullable<unknown>,
  TDeps = FormDependencies,
> = FormDynamic<TProps & FormObject, { ctx: TContext; deps: TDeps }>

export interface FormStatefulFieldBase<
  TType extends FormFieldType,
  TValue,
  TContext = NonNullable<unknown>,
  TDeps = FormDependencies,
  TProps = FormObject,
> {
  /** Raw path used to read/write the field value in form state. */
  key: string
  /** Discriminant used by the field registry. */
  type: TType
  /** Initial field value. */
  default?: FormDynamic<TValue, { ctx: TContext; api: FormFieldApi<TValue, FormValue, TContext> }>
  /** Label rendered by the field wrapper. */
  label?: FormText
  /** Optional supporting copy rendered near the control, or a tooltip/modal variant. Callbacks receive `{ ctx, deps, api }`. */
  description?:
    | FormText
    | FormFieldDescription
    | FormFieldCallback<FormText | FormFieldDescription, TContext, TDeps, TValue>
  /** Optional right-side hint rendered by the field wrapper. Callbacks receive `{ ctx, deps, api }`. */
  hint?: FormText | FormFieldCallback<FormText, TContext, TDeps, TValue>
  /** Optional help text rendered under the control. Callbacks receive `{ ctx, deps, api }`. */
  help?: FormText | FormFieldCallback<FormText, TContext, TDeps, TValue>
  /** Optional rich content rendered beside the label. Takes precedence over `hint`. */
  labelExtra?: FormRenderable
  /** Placeholder forwarded to controls that support placeholders. Callbacks receive `{ ctx, deps, api }`. */
  placeholder?: FormText | FormFieldCallback<FormText, TContext, TDeps, TValue>
  /** Raw dependency paths read before evaluating callbacks. */
  dependencies?: readonly (string | readonly [string, string])[]
  /** Item layout options for this field. */
  layout?: FormItemLayout
  /** Control props: the typed props of this kind plus any Nuxt UI prop as passthrough. */
  props?: FormFieldProps<TProps, TContext, TDeps>
  /** Disables the field without removing it from form state. */
  disabled?: FormFieldCallback<boolean, TContext, TDeps, TValue>
  /**
   * Why the field is disabled, shown under the control with a lock icon only while the `disabled`
   * callback holds. Static text, or a callback receiving `{ ctx, deps, api }` that returns nothing
   * when no reason applies.
   */
  disabledReason?: FormText | FormFieldCallback<FormText | undefined, TContext, TDeps, TValue>
  /** Controls whether the field is rendered. Hidden fields can still be part of form state. */
  condition?: FormFieldCallback<boolean, TContext, TDeps, TValue>
  /** Validation behavior for this field. */
  validation?: FormValidationConfig<TValue, TContext, TDeps>
  /** Marks this field as required. */
  required?: boolean | FormFieldCallback<boolean, TContext, TDeps, TValue>
  /** Message used by the required rule. */
  requiredMessage?: FormText
  /**
   * Whether a value counts as empty, for the field that holds a value the generic check cannot
   * judge: a multi-select scope whose `{ mode: 'selected', ids: [] }` selects nothing. A form page
   * section reads it to count the field as missing or not provided; without it, `null`,
   * `undefined`, a blank string and an empty array are empty.
   */
  empty?(value: TValue): boolean
  /** Native Regle validation rules. */
  validators?: FormValidatorsConfig<TContext>
  /** Input/output transforms for this field. */
  transform?: FormTransformConfig<TValue, FormValue, TContext, TDeps>
  /** Submit/output behavior for this field. */
  submit?: {
    /** Excludes the field from submitted output while keeping it in internal form state. */
    omit?: boolean
  }
  /** Runs after this field value changes. */
  watch?: (params: { value: TValue; api: FormFieldApi<TValue> }) => void
  /** Vue watch options used by the field value effect. */
  watchOptions?: { deep?: boolean; immediate?: boolean }
  /** Runs when the resolved dependency object changes. */
  onDependencyChange?: FormFieldCallback<FormMaybePromise<void>, TContext, TDeps, TValue>
  /** Runs after the field renderer is mounted. */
  onRendered?: FormFieldCallback<FormMaybePromise<void>, TContext, TDeps, TValue>
  /** Keeps the field in internal state while excluding it from rendering and submitted output. */
  ignore?: boolean
  /** Enables a field-level dirty reset affordance. */
  dirtyCheck?: boolean
  /** Wraps the field body in an expandable section. */
  collapsible?: boolean
  /** Initial collapsed state when `collapsible` is enabled. */
  collapsed?: boolean
  /** Debounces or throttles value/dependency effects. */
  stateEffect?: { type: 'debounce' | 'throttle'; duration: number }
}

/**
 * Base properties for stateless visual fields.
 */
export interface FormStatelessFieldBase<
  TType extends FormFieldType,
  TContext = NonNullable<unknown>,
  TDeps = FormDependencies,
  TProps = FormObject,
> {
  /** Stable key for renderer identity. Stateless fields do not write form state. */
  key: string
  /** Discriminant used by the field registry. */
  type: TType
  /** Item layout options for this field. */
  layout?: FormItemLayout
  /** Control props: the typed props of this kind plus any Nuxt UI prop as passthrough. */
  props?: FormFieldProps<TProps, TContext, TDeps>
  /** Controls whether the field is rendered. */
  condition?: FormFieldCallback<boolean, TContext, TDeps>
  /** Excludes this renderer from the runtime. */
  ignore?: boolean
}

/**
 * Base properties for structural fields that render children.
 */
export interface FormContainerFieldBase<
  TType extends FormFieldType,
  TContext = NonNullable<unknown>,
  TDeps = FormDependencies,
  TProps = FormObject,
> {
  /** Stable renderer key. */
  key: string
  /** Discriminant used by the field registry. */
  type: TType
  /** Optional title/label for structural renderers that expose one. */
  label?: FormText
  /** Optional supporting copy for structural renderers. */
  description?: FormText
  /** Child fields rendered inside this field. */
  fields: readonly FormField<TContext, TDeps>[]
  /** Raw dependency paths read before evaluating callbacks. */
  dependencies?: readonly (string | readonly [string, string])[]
  /** Container layout options. */
  layout?: FormContainerLayout
  /** Control props: the typed props of this kind plus any Nuxt UI prop as passthrough. */
  props?: FormFieldProps<TProps, TContext, TDeps>
  /** Controls whether the field is rendered. */
  condition?: FormFieldCallback<boolean, TContext, TDeps>
  /** Excludes this container and its children from the runtime. */
  ignore?: boolean
  /** Runs after the container value changes. */
  watch?: (params: { value: FormValue; api: FormFieldApi<FormValue> }) => void
  /** Vue watch options used by the container value effect. */
  watchOptions?: { deep?: boolean; immediate?: boolean }
  /** Runs when the resolved dependency object changes. */
  onDependencyChange?: FormFieldCallback<FormMaybePromise<void>, TContext, TDeps>
  /** Runs after the container renderer is mounted. */
  onRendered?: FormFieldCallback<FormMaybePromise<void>, TContext, TDeps>
  /** Debounces or throttles value/dependency effects. */
  stateEffect?: { type: 'debounce' | 'throttle'; duration: number }
}
