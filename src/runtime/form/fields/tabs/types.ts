import type { FormFieldCallback } from '../../types/callbacks'
import type { FormField } from '../../types/field'
import type { FormStatelessFieldBase } from '../../types/field-base'
import type { FormContainerLayout } from '../../types/layout'
import type { FormText } from '../../types/utils'

export interface FormTab<TContext = NonNullable<unknown>, TDeps = NonNullable<unknown>> {
  key: string
  label: FormText
  icon?: string
  description?: FormText
  fields: readonly FormField<TContext, TDeps>[]
  condition?: FormFieldCallback<boolean, TContext, TDeps>
}

export interface FormTabsProps {
  /**
   * `link` (the default) underlines the chosen tab, `pill` fills it, and `segmented` draws the tabs
   * as a segmented control, the look of a small switch such as languages.
   */
  variant?: 'pill' | 'link' | 'segmented'
  /**
   * Where the tab switch sits: above the tab fields (`inline`, the default), or in the header of
   * the form page section around the field (`header`), beside its title, so a switch between
   * versions of the same fields (one per language) reads as a setting of the whole section. A
   * field outside a section keeps the switch inline.
   *
   * @example
   * ```ts
   * { key: 'languages', type: 'tabs', props: { variant: 'segmented', placement: 'header' },
   *   tabs: ['fr', 'en', 'ar'].map((language) => ({ key: language, label: language.toUpperCase(),
   *     fields: [{ key: `name.${language}`, type: 'text', label: 'Nom' }] })) }
   * ```
   */
  placement?: 'inline' | 'header'
  /** Size of the `segmented` switch: `md` (the default) or `sm`. */
  size?: 'sm' | 'md'
}

export interface FormTabsField<
  TContext = NonNullable<unknown>,
  TDeps = NonNullable<unknown>,
> extends Omit<FormStatelessFieldBase<'tabs', TContext, TDeps, FormTabsProps>, 'layout'> {
  tabs: readonly FormTab<TContext, TDeps>[]
  defaultTab?: string
  layout?: FormContainerLayout
}
