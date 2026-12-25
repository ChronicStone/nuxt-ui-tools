import type { FormStatefulFieldBase } from '../../types/field-base'
import type { FieldOptionValue, NullableValue } from '../../types/field-output-utils'
import type {
  FormOptionItem,
  FormOptionRenderers,
  FormOptionValue,
  FormOptionsSource,
} from '../../types/options'

export interface FormRadioProps {
  /**
   * `list` (the default) lines up bare radios, `card` frames each option on its own, and `table`
   * joins the options into one framed list with a divider between rows and the selected row
   * tinted, a good fit for a choice of roles with a description each. `chip` draws each option as
   * a chip as tall as an input of the control size, on one wrapping line, its `tone` as a square mark: a short category such as a
   * family of products.
   */
  variant?: 'list' | 'card' | 'table' | 'chip'
  orientation?: 'horizontal' | 'vertical'
  indicator?: 'start' | 'end' | 'hidden'
}

export interface FormRadioField<
  TContext = NonNullable<unknown>,
  TDeps = NonNullable<unknown>,
  TValue extends FormOptionValue = FormOptionValue,
  TOption extends FormOptionItem<TValue> = FormOptionItem<TValue>,
>
  extends
    FormStatefulFieldBase<'radio', TValue | null, TContext, TDeps, FormRadioProps>,
    FormOptionRenderers<TOption> {
  options: FormOptionsSource<TOption, TContext, TDeps, TValue | null>
}

export type RadioFieldOutput<TField> = FieldOptionValue<TField> | NullableValue
