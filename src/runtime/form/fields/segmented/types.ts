import type { FormStatefulFieldBase } from '../../types/field-base'
import type { FieldOptionValue, NullableValue } from '../../types/field-output-utils'
import type { FormOptionItem, FormOptionValue, FormOptionsSource } from '../../types/options'
import type { FormControlSize } from '../../types/ui'

/**
 * Presentation of a segmented field.
 *
 * @example
 * ```ts
 * // Two choices as one control, as tall as the inputs of the same row.
 * { key: 'buyer', type: 'segmented', options: [
 *   { value: 'INDIVIDUAL', label: 'Particulier', icon: 'i-lucide-user' },
 *   { value: 'ORGANISATION', label: 'Organisation', icon: 'i-lucide-building-2' },
 * ] }
 *
 * // Equal parts over the whole column.
 * props: { width: 'fill' }
 * ```
 */
export interface FormSegmentedProps {
  /** `fit` (the default) sizes the track to its choices; `fill` spreads them over the field. */
  width?: 'fit' | 'fill'
  /**
   * Control size, like an input's. Defaults to the form's control size, so the track is exactly
   * as tall as the inputs beside it.
   */
  size?: FormControlSize
}

/**
 * A choice among a few short options, drawn side by side in one track with the chosen one raised.
 * It writes one value like a radio. Options take `label`, `icon` and `disabled`; a description,
 * avatar, chip or suffix is not drawn, since the track holds one line.
 */
export interface FormSegmentedField<
  TContext = NonNullable<unknown>,
  TDeps = NonNullable<unknown>,
  TValue extends FormOptionValue = FormOptionValue,
  TOption extends FormOptionItem<TValue> = FormOptionItem<TValue>,
> extends FormStatefulFieldBase<'segmented', TValue | null, TContext, TDeps, FormSegmentedProps> {
  options: FormOptionsSource<TOption, TContext, TDeps, TValue | null>
}

export type SegmentedFieldOutput<TField> = FieldOptionValue<TField> | NullableValue
