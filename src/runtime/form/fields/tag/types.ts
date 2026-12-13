import type { FormStatefulFieldBase } from '../../types/field-base'
import type {
  FormAnyOptionConfig,
  FormOptionItem,
  FormOptionValueRenderers,
} from '../../types/options'

/**
 * Built-in item formats. `email` trims and lowercases each value, then checks it is an e-mail
 * address, with a localized message.
 */
export type FormTagFormat = 'email'

/**
 * What one value of a tag field is: how typed text becomes a value, and when a value is valid.
 *
 * @example
 * ```ts
 * // SIRET numbers typed with or without spaces, kept as 14 digits.
 * item: {
 *   normalize: (raw) => raw.replace(/\s+/g, '') || null,
 *   validate: (value) => /^\d{14}$/.test(value) || 'A SIRET has 14 digits',
 * }
 * ```
 */
export interface FormTagItem {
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
   * What the control does when its tags do not fit on one line. `wrap` (default) grows the control
   * onto more lines. `collapse` keeps it one line high at every width: the tags that do not fit are
   * replaced by a `+N` tag, and focusing the field or clicking `+N` opens it over the content below
   * with every tag, still editable. `+N` turns red when it hides an invalid value.
   */
  overflow?: 'wrap' | 'collapse'
}

/**
 * A list of typed values, entered as tags: e-mails, SIRET numbers, keywords. Enter, comma,
 * semicolon, Tab, leaving the field, and pasting a list each turn text into tags. With `options`, a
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
  /** What one value is: its format, its normalization, and its check. */
  item?: FormTagItem
  /**
   * Values suggested in a menu while the user types: the option config of the select and the
   * auto-complete, static or with a remote search. A tag picked from an option shows its label.
   */
  options?: FormAnyOptionConfig<TOption, TContext, TDeps, readonly string[]>
}

export type TagFieldOutput = readonly string[]
