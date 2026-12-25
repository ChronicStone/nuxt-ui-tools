import type { FormStatefulFieldBase } from '../../types/field-base'
import type { FieldOptionValue, NullableValue } from '../../types/field-output-utils'
import type {
  FormOptionConfig,
  FormOptionItem,
  FormOptionRenderers,
  FormOptionValue,
  FormOptionsSource,
} from '../../types/options'

export interface FormCheckboxGroupProps {
  /**
   * `list` (the default) lines up bare checkboxes, `card` frames each option on its own, and
   * `table` joins the options into one framed list with a divider between rows. `chip` draws each
   * option as a chip as tall as an input of the control size, on one wrapping line, a chosen one
   * tinted with a check.
   */
  variant?: 'table' | 'list' | 'card' | 'chip'
  orientation?: 'horizontal' | 'vertical'
  indicator?: 'start' | 'end' | 'hidden'
}

export interface FormCheckboxGroupField<
  TContext = NonNullable<unknown>,
  TDeps = NonNullable<unknown>,
  TValue extends FormOptionValue = FormOptionValue,
  TOption extends FormOptionItem<TValue> = FormOptionItem<TValue>,
>
  extends
    FormStatefulFieldBase<
      'checkbox-group',
      readonly TValue[] | null,
      TContext,
      TDeps,
      FormCheckboxGroupProps
    >,
    FormOptionRenderers<TOption> {
  options:
    | FormOptionConfig<TOption, TContext, TDeps, readonly TValue[] | null>
    | FormOptionsSource<TOption, TContext, TDeps, readonly TValue[] | null>
}

export type CheckboxGroupFieldOutput<TField> = readonly FieldOptionValue<TField>[] | NullableValue
