import type { FormStatefulFieldBase } from '../../types/field-base'
import type { NullableValue } from '../../types/field-output-utils'
import type { FormAnyOptionConfig, FormOptionItem, FormOptionRenderers } from '../../types/options'
import type { FormText } from '../../types/utils'
import type { FormTextMask } from '../../utils/mask'

export interface FormTextProps {
  inputType?: 'text' | 'email' | 'url' | 'tel' | 'search'
  prefix?: FormText
  suffix?: FormText
  icon?: string
  trailingIcon?: string
  mono?: boolean
  clearable?: boolean
  maxlength?: number
  mask?: FormTextMask
  maskOutput?: 'masked' | 'raw'
}

/**
 * Free text. With `options`, a menu suggests values while the user types, from a static list or a
 * remote search: picking one writes its value into the field, and any other text stays allowed.
 *
 * @example
 * ```ts
 * { type: 'text', key: 'city', options: ['Lyon', 'Paris', 'Saint-Étienne'] }
 * ```
 */
export interface FormTextField<
  TContext = NonNullable<unknown>,
  TDeps = NonNullable<unknown>,
  TOption extends FormOptionItem<string> = FormOptionItem<string>,
>
  extends
    FormStatefulFieldBase<'text', string | null, TContext, TDeps, FormTextProps>,
    FormOptionRenderers<TOption> {
  /**
   * Values suggested while the user types: the option config of the select and the auto-complete,
   * static or with a remote search. The field keeps any typed text; an option only fills it in.
   */
  options?: FormAnyOptionConfig<TOption, TContext, TDeps, string | null>
}

export type TextFieldOutput = string | NullableValue
