import type { FormValue } from './'
import type { FormAction } from './actions'
import type { FormApi, FormSubmitHandler } from './api'
import type { FormFieldCallback } from './callbacks'
import type { FormContextData, FormContextDefinition } from './context'
import type { FormField } from './field'
import type { FormLayoutConfig } from './layout'
import type {
  FormControlsConfig,
  FormDrawerConfig,
  FormFullscreenConfig,
  FormHeaderConfig,
  FormModalConfig,
} from './schema'
import type { FormUiConfig } from './ui'
import type { FormText } from './utils'

/**
 * One section of a form page: a card in the page and an entry in its navigation.
 *
 * Every text accepts a function, so it can be translated:
 * `label: () => t('account.sections.identity')`.
 *
 * @example
 * ```ts
 * export function identitySection() {
 *   return defineFormPageSection({
 *     key: 'identity',
 *     label: 'Identity',
 *     description: 'display name, legal entity and official identifiers',
 *     fields: [
 *       { key: 'name', type: 'text', label: 'Name', required: true },
 *       { key: 'legalEntity', type: 'text', label: 'Legal entity', required: true },
 *     ],
 *   })
 * }
 * ```
 */
export interface FormPageSection<
  TContext = NonNullable<unknown>,
  TFields extends readonly FormField<TContext>[] = readonly FormField<TContext>[],
> {
  /**
   * Names the section: its navigation entry, its scroll target, and the URL hash that opens the
   * page on it (`#identity`). Also used as the section element's `id`, so keep it unique on the
   * page. It does not prefix the keys of the section's fields.
   */
  key: string
  /** Title on the section card and in the navigation. */
  label: FormText
  /** Supporting copy next to the title. */
  description?: FormText
  /**
   * Lets the section's content reach the card's edges: the body under the heading has no padding,
   * neither the surface's nor one set with `ui.page.ui.sectionBody`. For a block that draws its own
   * rows, such as a price grid.
   */
  flush?: boolean
  /**
   * Iconify icon drawn before the title, so each section of a long page reads at a glance
   * (`'i-lucide-map-pin'` for an address). Style it with `ui.page.ui.sectionIcon`.
   */
  icon?: string
  /**
   * Marks the section optional while nothing is entered in it, and leaves it out of the sections
   * left to complete. A section without a required field is optional already; set this when its
   * required fields are filled by their defaults and the user has nothing to do there. Set
   * `false` to keep a section required when its only required fields are the cells of array rows.
   */
  optional?: boolean
  /** Grid of the section's fields, merged over the schema `layout`. */
  layout?: FormLayoutConfig
  /**
   * Columns, out of twelve, the section takes once the sections area is at least 48rem wide, so
   * short sections sit side by side: `span: 4` next to `span: 8`. Sections fill the rows in order
   * and the ones sharing a row stretch to the same height. Below that width, or without a `span`,
   * the section takes the whole row.
   */
  span?: number
  /**
   * Places the section in the page's side column, a second column beside the main one, so a short
   * card (billing, documents) keeps its own height instead of stretching to a neighbour's. The
   * main sections stack in the first column and the `aside` sections in the second, each in
   * declaration order, and the two columns are not aligned row by row. The side column is 372px
   * wide (`--nut-form-page-aside-width`) once the sections area is at least 48rem wide; below that
   * width the page is one column: the main sections, then the `aside` ones. A page where no
   * section is `aside` keeps its layout; once one is, `span` has no effect, whether the `aside`
   * section shows or not. A column without a visible section is not drawn, and the other takes the
   * whole row.
   */
  aside?: boolean
  /** Raw dependency paths read before evaluating `condition`. */
  dependencies?: readonly (string | readonly [string, string])[]
  /** Hides the section, its navigation entry, and its fields while it returns `false`. */
  condition?: FormFieldCallback<boolean, TContext>
  /** Fields of the section. They write at the form root, as if the section were not there. */
  fields: TFields
}

/**
 * Side navigation of a form page. Its entries are the page sections.
 */
export interface FormPageNavigationConfig {
  /** Heading above the entries, e.g. `'Création'`. Accepts a function to translate it. */
  title?: FormText
  /**
   * Shows the navigation only when the page has at least this many visible sections. Below it,
   * the page is one focused column of content: two short sections gain nothing from a side
   * navigation. Without it, the navigation always shows.
   */
  minSections?: number
}

/** Widths of the main and side columns of a page with `aside` sections, as CSS lengths. */
export interface FormPageAsideColumnConfig {
  /** Width of the side column. Defaults to `--nut-form-page-aside-width`, else 372px. */
  width?: string
  /** Narrowest the main sections may get beside the side column. Defaults to 48rem. */
  mainMin?: string
}

/**
 * Schema accepted by `defineFormPageSchema`: a form schema whose `sections` replace `fields`.
 */
export interface FormPageSchemaInput<
  TContext extends FormContextDefinition | undefined,
  TSections extends readonly FormPageSection<FormContextData<TContext>>[],
> {
  /** Stable key used by persistence, diagnostics, and test selectors. */
  formKey?: string
  /** Page heading: `title`, `description`, and the `eyebrow` above the title. */
  header?: FormHeaderConfig
  /** Form-scoped data sources exposed to fields as `ctx`. */
  context?: TContext
  /** Default grid of every section. */
  layout?: FormLayoutConfig
  /** Form-scoped presentation overrides, merged after app defaults. */
  ui?: FormUiConfig
  /** Runtime lifecycle and validation controls. `dirtyCheck` rings the modified sections. */
  controls?: FormControlsConfig
  /** Modal-shell sizing, used when the same schema opens in a modal. */
  modal?: FormModalConfig
  /** Drawer-shell sizing, used when the same schema opens in a drawer. */
  drawer?: FormDrawerConfig
  /** Fullscreen-shell behavior, used when the same schema opens fullscreen. */
  fullscreen?: FormFullscreenConfig
  /** Page actions. Omit to render the built-in submit action. */
  actions?: readonly FormAction[]
  /** Runs after validation and before the external submit handler. Return `false` to cancel submit. */
  onBeforeSubmit?: FormSubmitHandler<FormValue, never>
  /** Submit lifecycle hook. */
  submit?: (params: {
    value: FormValue
    api: FormApi
    ctx: FormContextData<TContext>
  }) => Promise<void> | void
  /** Side navigation of the page. */
  navigation?: FormPageNavigationConfig
  /**
   * Widths of the two columns of a page with `aside` sections. Set, the side column is `width`
   * wide and stands beside the main sections as long as they keep at least `mainMin`; narrower,
   * it moves under them, both full width. It replaces the default switch at 48rem of sections
   * area, so the breakpoint follows the widths instead of a fixed size.
   *
   * @example
   * ```ts
   * // A 340px side column, beside sections at least 780px wide (from 1132px of sections area).
   * asideColumn: { width: '340px', mainMin: '780px' }
   * ```
   */
  asideColumn?: FormPageAsideColumnConfig
  /** Sections of the page, in navigation order. */
  sections: TSections
}

/**
 * Card field generated from a section. It renders the section when the schema opens in an
 * overlay, and its fields keep their root paths because a card adds no path segment.
 */
export type FormPageSectionCard<TSection> = TSection extends {
  readonly key: infer TKey extends string
  readonly fields: infer TFields
}
  ? { readonly type: 'card'; readonly key: TKey; readonly fields: TFields }
  : never

/** Card fields generated from the sections of a form page, in order. */
export type FormPageSectionCards<TSections extends readonly FormValue[]> = {
  readonly [TIndex in keyof TSections]: FormPageSectionCard<TSections[TIndex]>
}

/**
 * Schema returned by `defineFormPageSchema`: a normal form schema whose `fields` are the cards
 * generated from `sections`, plus the `sections` and `navigation` that `FormPage` reads.
 */
export type FormPageSchema<TInput extends { readonly sections: readonly FormValue[] }> = TInput & {
  readonly fields: FormPageSectionCards<TInput['sections']>
}

/** A section paired with the card generated for it, as the page runtime reads them. */
export interface FormPageSectionEntry {
  section: FormPageSection
  card: FormField
}

/** How a form page scrolls to a section. */
export interface FormPageScrollOptions {
  /** Defaults to `smooth`, or `instant` when the user prefers reduced motion. */
  behavior?: ScrollBehavior
  /** Records the section in the URL hash. Defaults to the page `hash` option. */
  hash?: boolean
  /** Moves focus to the section title, for keyboard and screen reader users. */
  focus?: boolean
}

/**
 * Where a section stands:
 *
 * - `invalid`: it shows at least one validation error, which only appears once the user left the
 *   field or tried to submit, so a section nobody touched is never `invalid`
 * - `pending`: a required field has no value yet, in a required section, or in an optional one
 *   the user started and left incomplete
 * - `complete`: nothing required is missing and it shows no error; an optional section also
 *   needs a value, entered by the user or provided by the form input
 * - `optional`: an optional section without any entered value, where there is nothing to do
 *
 * `invalid` and `pending` are the sections that keep the form from being submitted, and the only
 * ones the navigation counts as left to complete.
 */
export type FormPageSectionStatus = 'invalid' | 'pending' | 'complete' | 'optional'

/**
 * Live state of a visible section, as the page navigation and section slots receive it.
 */
export interface FormPageSectionState {
  /** Section key. */
  key: string
  /** True when the section sits in the side column of the page, see `FormPageSection.aside`. */
  aside: boolean
  /** Position among the visible sections. */
  index: number
  /** Resolved title. */
  label: string
  /** Resolved supporting copy. */
  description?: string
  /** Icon drawn before the title. */
  icon?: string
  /**
   * True when the section is declared optional, or declares nothing and has no required field
   * outside array items.
   */
  optional: boolean
  /** Number of required fields without a value, the fields of array items included. */
  missing: number
  /** Number of required fields, the fields of array items included. */
  required: number
  /**
   * Columns, out of twelve, the section takes on a wide sections area: 12 without a `span`. Not
   * applied while the page has a side column.
   */
  span: number
  /** Where the section stands, see `FormPageSectionStatus`. */
  status: FormPageSectionStatus
  /** True when a value of the section differs from the form's baseline. */
  dirty: boolean
  /** Dirty paths inside the section. */
  dirtyPaths: readonly string[]
}
