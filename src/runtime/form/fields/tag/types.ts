import type { FormStatefulFieldBase } from '../../types/field-base'
import type {
  FormAnyOptionConfig,
  FormOptionItem,
  FormOptionValueRenderers,
} from '../../types/options'
import type { FormArrayPrimitiveItemField } from '../array-primitive/types'

/**
 * Built-in item formats. `email` trims and lowercases each value, then checks it is an e-mail
 * address, with a localized message.
 */
export type FormTagFormat = 'email'

/**
 * What one value of a tag field is: the field it is typed in, how typed text becomes a value, and
 * when a value is valid.
 *
 * @example
 * ```ts
 * // SIRET numbers typed with or without spaces, kept as 14 digits, with a register search.
 * item: {
 *   field: { type: 'text', props: { mono: true }, options: establishmentSearch },
 *   normalize: (raw) => raw.replace(/\s+/g, '') || null,
 *   validate: (value) => /^\d{14}$/.test(value) || 'A SIRET has 14 digits',
 * }
 * ```
 */
export interface FormTagItem<TContext = NonNullable<unknown>, TDeps = NonNullable<unknown>> {
  /**
   * The field the next value is typed in, drawn in place of the « Add » button once it is pressed:
   * any value field of the form, with its props, its `options` (a text field's suggestions) and its
   * `validators`, which each tag is checked against too. Defaults to a text field with the tag
   * field's `placeholder`, `options` and `dependencies`.
   */
  field?: FormArrayPrimitiveItemField<TContext, TDeps>
  /** Built-in format, applied before `normalize` and `validate`. */
  format?: FormTagFormat
  /**
   * Turns typed or pasted text into the stored value, after the format's own clean-up. Return
   * `null` to drop the text. Two texts that normalize to the same value make one tag.
   */
  normalize?: (raw: string) => string | null
  /**
   * Checks one value, after the format's own check. Return `true` when it is valid, or the message
   * shown on its tag. An invalid value stays in the field as a red tag and blocks submit.
   */
  validate?: (value: string) => true | string
}

export interface FormTagProps {
  /**
   * Accepts values typed by the user. Defaults to `true`. `false` keeps only values picked from
   * `options`, and typed text adds a tag only when it names an option.
   */
  allowCustom?: boolean
  /** Most tags the field holds. Further text is not added. */
  max?: number
  /**
   * What the field does when its tags do not fit on one line. `wrap` (default) grows the row onto
   * more lines. `collapse` keeps it one line high at every width: the tags that do not fit are
   * replaced by a `+N` tag, and « Add » or `+N` opens every tag over the content below, with the
   * item's field open after them. `+N` turns red when it hides an invalid value.
   */
  overflow?: 'wrap' | 'collapse'
}

/**
 * A list of typed values, shown as tags in a row: e-mails, SIRET numbers, keywords. The « Add »
 * button after the tags opens the item's field in its place; Enter, comma, semicolon, leaving the
 * field, and pasting a list each turn its text into tags, and Escape closes it. With `options`, a
 * menu suggests values while the user types, from a static list or a remote search.
 *
 * @example
 * ```ts
 * { type: 'tag', key: 'emails', item: { format: 'email' } }
 * ```
 */
export interface FormTagField<
  TContext = NonNullable<unknown>,
  TDeps = NonNullable<unknown>,
  TOption extends FormOptionItem<string> = FormOptionItem<string>,
>
  extends
    FormStatefulFieldBase<'tag', readonly string[], TContext, TDeps, FormTagProps>,
    FormOptionValueRenderers<TOption> {
  /** What one value is: the field it is typed in, its format, its normalization, and its check. */
  item?: FormTagItem<TContext, TDeps>
  /**
   * Values suggested in a menu while the user types: the option config of the select and the
   * auto-complete, static or with a remote search. A tag picked from an option shows its label.
   */
  options?: FormAnyOptionConfig<TOption, TContext, TDeps, readonly string[]>
}

export type TagFieldOutput = readonly string[]
