import type { FormStatefulFieldBase } from '../../types/field-base'
import type { NullableValue } from '../../types/field-output-utils'
import type { FormText } from '../../types/utils'

export interface FormPasswordVisibilityToggle {
  showIcon?: string
  hideIcon?: string
  showLabel?: FormText
  hideLabel?: FormText
}

export interface FormPasswordRequirement {
  key: string
  label: FormText
  validate: (value: string) => boolean
}

export interface FormPasswordProps {
  requirements?: readonly FormPasswordRequirement[]
  /**
   * Where the requirements checklist shows. `inline` (default) lists the rules under the field and
   * never covers what follows it; `popover` floats a checklist with a progress bar while focused;
   * `none` keeps the rules as validation only (a confirmation field that repeats them).
   */
  requirementsDisplay?: 'inline' | 'popover' | 'none'
  visibilityToggle?: boolean | FormPasswordVisibilityToggle
}

export type FormPasswordField<
  TContext = NonNullable<unknown>,
  TDeps = NonNullable<unknown>,
> = FormStatefulFieldBase<'password', string | null, TContext, TDeps, FormPasswordProps>

export type PasswordFieldOutput = string | NullableValue
