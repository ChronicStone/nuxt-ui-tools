import type { FormBandTone } from './api'
import type { FormFieldType } from './field-base'

export type FormDensity = 'compact' | 'default' | 'comfortable'
export type FormControlSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'
export type FormUiClass = string

export interface FormControlUi {
  [slot: string]: FormUiClass | undefined
}

export interface FormFieldControlConfig {
  size?: FormControlSize
  class?: FormUiClass
  ui?: FormControlUi
}

export type FormFieldControlConfigs = Partial<Record<FormFieldType, FormFieldControlConfig>> & {
  [type: string]: FormFieldControlConfig | undefined
}

export interface FormRootUi {
  root?: FormUiClass
  header?: FormUiClass
  headerContent?: FormUiClass
  heading?: FormUiClass
  eyebrow?: FormUiClass
  title?: FormUiClass
  description?: FormUiClass
  stepper?: FormUiClass
  step?: FormUiClass
  viewport?: FormUiClass
  grid?: FormUiClass
  skeleton?: FormUiClass
  skeletonField?: FormUiClass
  skeletonLabel?: FormUiClass
  skeletonControl?: FormUiClass
  footer?: FormUiClass
  close?: FormUiClass
  /** Band (error, warning, info, success, loading) a submit leaves inside the form: every tone. */
  band?: FormUiClass
  bandIcon?: FormUiClass
  bandTitle?: FormUiClass
  bandDescription?: FormUiClass
  /**
   * One tone of the band. These classes come after the defaults and the shared `band*` slots, so an
   * app sets its own palette here (`bands.error.root: 'bg-pink-100 dark:bg-pink-950'`).
   */
  bands?: Partial<Record<FormBandTone, FormBandToneUi>>
  /** Soft shadow at the scrolled edges of an overlay body (its colour is a `from-*` class). */
  scrollEdge?: FormUiClass
}

export interface FormBandToneUi {
  /** Surface, text colour and hairlines of the strip. */
  root?: FormUiClass
  icon?: FormUiClass
  title?: FormUiClass
  description?: FormUiClass
}

/** Slots forwarded to UFormField plus form-engine-owned body controls. */
export interface FormFieldUi {
  root?: FormUiClass
  wrapper?: FormUiClass
  labelWrapper?: FormUiClass
  label?: FormUiClass
  container?: FormUiClass
  description?: FormUiClass
  error?: FormUiClass
  hint?: FormUiClass
  labelExtra?: FormUiClass
  help?: FormUiClass
  disabledReason?: FormUiClass
  disabledReasonIcon?: FormUiClass
  /** The ⓘ of a field description shown as a tooltip or a "more" dialog (default `size-3.5`). */
  descriptionIcon?: FormUiClass
  body?: FormUiClass
  content?: FormUiClass
  pending?: FormUiClass
  collapsible?: FormUiClass
  collapseTrigger?: FormUiClass
  reset?: FormUiClass
}

export interface FormSectionUi {
  root?: FormUiClass
  label?: FormUiClass
  description?: FormUiClass
}

export interface FormTabsUi {
  root?: FormUiClass
  list?: FormUiClass
  trigger?: FormUiClass
  content?: FormUiClass
  fields?: FormUiClass
}

export interface FormActionsUi {
  root?: FormUiClass
  left?: FormUiClass
  right?: FormUiClass
  button?: FormUiClass
}

/** Slots for a group and its underlying UFieldGroup. */
export interface FormGroupUi {
  root?: FormUiClass
  base?: FormUiClass
}

export interface FormTreeSelectUi {
  root?: FormUiClass
  trigger?: FormUiClass
  triggerLabel?: FormUiClass
  content?: FormUiClass
  search?: FormUiClass
  tree?: FormUiClass
  empty?: FormUiClass
}

/** Slots for the inline tree and its underlying Nuxt UI tree. */
export interface FormTreeUi {
  root?: FormUiClass
  item?: FormUiClass
  itemWithChildren?: FormUiClass
  listWithChildren?: FormUiClass
  link?: FormUiClass
  linkLeadingIcon?: FormUiClass
  linkLabel?: FormUiClass
  linkTrailing?: FormUiClass
  linkTrailingIcon?: FormUiClass
  selectionControl?: FormUiClass
}

export interface FormMatrixUi {
  root?: FormUiClass
  table?: FormUiClass
  head?: FormUiClass
  headerRow?: FormUiClass
  corner?: FormUiClass
  columnHeader?: FormUiClass
  body?: FormUiClass
  row?: FormUiClass
  rowHeader?: FormUiClass
  rowLabel?: FormUiClass
  rowDescription?: FormUiClass
  section?: FormUiClass
  sectionHeader?: FormUiClass
  sectionLabel?: FormUiClass
  sectionDescription?: FormUiClass
  cell?: FormUiClass
  control?: FormUiClass
}

export interface FormArrayListUi {
  root?: FormUiClass
  header?: FormUiClass
  title?: FormUiClass
  description?: FormUiClass
  empty?: FormUiClass
  tabs?: FormUiClass
  tab?: FormUiClass
  item?: FormUiClass
  itemHeader?: FormUiClass
  itemTitle?: FormUiClass
  itemActions?: FormUiClass
  variant?: FormUiClass
  fields?: FormUiClass
  list?: FormUiClass
  add?: FormUiClass
  action?: FormUiClass
}

export interface FormArrayCollapseUi {
  root?: FormUiClass
  header?: FormUiClass
  title?: FormUiClass
  description?: FormUiClass
  empty?: FormUiClass
  list?: FormUiClass
  item?: FormUiClass
  itemHeader?: FormUiClass
  trigger?: FormUiClass
  arrow?: FormUiClass
  itemTitle?: FormUiClass
  summary?: FormUiClass
  itemActions?: FormUiClass
  body?: FormUiClass
  fields?: FormUiClass
  add?: FormUiClass
  action?: FormUiClass
}

export interface FormArrayPrimitiveUi {
  root?: FormUiClass
  empty?: FormUiClass
  list?: FormUiClass
  item?: FormUiClass
  preview?: FormUiClass
  control?: FormUiClass
  action?: FormUiClass
  add?: FormUiClass
}

export interface FormArrayTableUi {
  root?: FormUiClass
  header?: FormUiClass
  title?: FormUiClass
  description?: FormUiClass
  frame?: FormUiClass
  viewport?: FormUiClass
  table?: FormUiClass
  head?: FormUiClass
  headerRow?: FormUiClass
  headerCell?: FormUiClass
  actionsHeader?: FormUiClass
  body?: FormUiClass
  row?: FormUiClass
  cell?: FormUiClass
  control?: FormUiClass
  actionsCell?: FormUiClass
  /** The leading column that holds the drag handle (`props.handle: 'start'`). */
  handleHeader?: FormUiClass
  handleCell?: FormUiClass
  /** A cell pinned to the start while the table scrolls sideways (`props.stickyStart`). */
  stickyCell?: FormUiClass
  /** Tooltip that shows the message of an invalid cell on hover and focus. */
  error?: FormUiClass
  /** Empty state, kept in view when the table scrolls sideways. */
  empty?: FormUiClass
  /** The empty state's icon (`emptyIcon`). */
  emptyIcon?: FormUiClass
  /** Holds the empty label and its description. */
  emptyText?: FormUiClass
  emptyTitle?: FormUiClass
  emptyDescription?: FormUiClass
  /** The add button inside the empty state (it replaces the footer one while the table is empty). */
  emptyAdd?: FormUiClass
  addCell?: FormUiClass
  add?: FormUiClass
  action?: FormUiClass
}

export interface FormOverlayUi {
  overlay?: FormUiClass
  content?: FormUiClass
}

/**
 * How the sections of a form page are drawn:
 *
 * - `card`: each section is a bordered card on the gray canvas of the page (default)
 * - `panel`: a card whose heading sits in a bar across its top, above the fields
 * - `plain`: no box. A section is its heading, description, and fields on the page itself,
 *   separated from the next by spacing and a hairline
 */
export type FormPageSurface = 'card' | 'panel' | 'plain'

/**
 * The `page` part of the form UI config: the surface of the sections and the `ui` slots of the
 * page parts. Both follow the usual layering: app config, then schema `ui`, then the `ui` prop.
 */
export interface FormPageUiConfig extends FormUiPartConfig<FormPageUi> {
  /** Defaults to `card`. */
  surface?: FormPageSurface
  /**
   * Shows where each section stands at the end of its heading: the required fields filled out of
   * the total while some are missing ("2 sur 3"), "Complété" once nothing is, "À corriger" while a
   * field shows an error, and "Facultatif" for an optional section with nothing entered, which
   * then carries its tag there instead of after the title. Off by default.
   */
  status?: boolean
}

/**
 * Slots of a form page and its parts. Data attributes carry the live state, so a slot can
 * restyle one state: `data-active` on the current navigation entry, `data-state`
 * (`complete`, `invalid`, `pending`, `optional`) on entries, indicators, and sections,
 * `data-dirty` on modified sections and entries.
 *
 * Sections and the navigation stay below the pinned header: the page gives each section its
 * `scroll-margin-top` and the navigation the `--nut-form-page-header` variable (the header's
 * measured height), rather than setting a variable every field inherits, so a header that
 * resizes restyles only them. `--nut-form-page-gap` is the room below the header (`24px` by
 * default); set it on an element around the navigation and sections, such as the root.
 */
export interface FormPageUi {
  /** The `<form>` element, which scrolls on its own and is the container of the page queries. */
  root?: FormUiClass
  /** Grid holding the navigation and the sections. */
  body?: FormUiClass
  header?: FormUiClass
  /**
   * Row holding the heading and the actions. Beside a navigation it adds no box of its own; on a
   * page without one it is the centered column the body shares, and carries the header padding.
   */
  headerRow?: FormUiClass
  headerContent?: FormUiClass
  heading?: FormUiClass
  eyebrow?: FormUiClass
  title?: FormUiClass
  /** Line under the title: the description and the unsaved-changes badge. */
  meta?: FormUiClass
  unsaved?: FormUiClass
  actions?: FormUiClass
  navigation?: FormUiClass
  /** Holds the navigation title and the entries. */
  navigationGroup?: FormUiClass
  navigationTitle?: FormUiClass
  navigationList?: FormUiClass
  /** List item around each entry. */
  navigationEntry?: FormUiClass
  navigationItem?: FormUiClass
  navigationIndicator?: FormUiClass
  /** Check of a complete section in the indicator. */
  navigationIndicatorIcon?: FormUiClass
  /** Dot in the indicator of the current section while it is pending or optional. */
  navigationIndicatorMarker?: FormUiClass
  navigationLabel?: FormUiClass
  /** The "Optional" tag of an entry whose optional section has nothing entered. */
  navigationOptional?: FormUiClass
  navigationDirty?: FormUiClass
  /** Wrapper under the entries, whose padding insets the summary. */
  navigationFooter?: FormUiClass
  /** The summary, with its top border: "3 sections left to complete". */
  navigationSummary?: FormUiClass
  /** The bold "3 sections" of the summary. */
  navigationSummaryCount?: FormUiClass
  sections?: FormUiClass
  /**
   * Main column of the sections, once the page declares an `aside` section. Stacks the
   * sections that are not `aside`.
   */
  sectionsMain?: FormUiClass
  /**
   * Side column of the sections, for the `aside` sections. Its width is the
   * `--nut-form-page-aside-width` variable (`372px` by default), set on the sections or an
   * element around them.
   */
  sectionsAside?: FormUiClass
  /** Placeholder card shown while the schema context loads. */
  sectionSkeleton?: FormUiClass
  section?: FormUiClass
  sectionHeader?: FormUiClass
  /** Tile around the section `icon`, before the title. */
  sectionIcon?: FormUiClass
  sectionTitle?: FormUiClass
  sectionDescription?: FormUiClass
  /** The "Optional" badge of an optional section with nothing entered. */
  sectionOptional?: FormUiClass
  /** Badge of where the section stands, with `page.status`. Carries `data-form-page-status`. */
  sectionStatus?: FormUiClass
  sectionActions?: FormUiClass
  sectionReset?: FormUiClass
  sectionBody?: FormUiClass
}

/** Parts of the `chip` variant of the radio and checkbox groups. Chips carry `data-state`. */
export interface FormChoiceChipsUi {
  root?: FormUiClass
  chip?: FormUiClass
  /** The square drawn from the option's `tone`. */
  mark?: FormUiClass
  /** The check of a chosen checkbox chip. */
  check?: FormUiClass
}

/** Parts of the segmented control. The items carry `data-state` (`checked`) and `data-value`. */
export interface FormSegmentedUi {
  /** The track around the items. Carries `data-size` and `data-width`. */
  root?: FormUiClass
  item?: FormUiClass
  itemIcon?: FormUiClass
  itemLabel?: FormUiClass
}

export interface FormUiPartConfig<TUi> {
  ui?: TUi
}

/**
 * Form-engine presentation defaults.
 *
 * Values from `app.config.nuxtUiTools.form` are merged first, then schema `ui`, then the
 * rendered form's `ui` prop. Individual field `props` remain the final override for the
 * underlying Nuxt UI control.
 */
export interface FormUiConfig {
  /** Maps the whole form to a consistent control size. */
  density?: FormDensity
  /** Explicit control-size override. */
  control?: { size?: FormControlSize; ui?: FormControlUi }
  /** Defaults for every control of a field kind, applied after shared control defaults. */
  fields?: FormFieldControlConfigs
  root?: FormUiPartConfig<FormRootUi>
  field?: FormUiPartConfig<FormFieldUi>
  actions?: FormUiPartConfig<FormActionsUi>
  section?: FormUiPartConfig<FormSectionUi>
  tabs?: FormUiPartConfig<FormTabsUi>
  /** The segmented control: the `segmented` field and the tabs drawn as segments. */
  segmented?: FormUiPartConfig<FormSegmentedUi>
  /** The `chip` variant of the radio and checkbox groups. */
  chips?: FormUiPartConfig<FormChoiceChipsUi>
  group?: FormUiPartConfig<FormGroupUi>
  tree?: FormUiPartConfig<FormTreeUi>
  treeSelect?: FormUiPartConfig<FormTreeSelectUi>
  matrix?: FormUiPartConfig<FormMatrixUi>
  arrayList?: FormUiPartConfig<FormArrayListUi>
  arrayTable?: FormUiPartConfig<FormArrayTableUi>
  arrayCollapse?: FormUiPartConfig<FormArrayCollapseUi>
  arrayPrimitive?: FormUiPartConfig<FormArrayPrimitiveUi>
  modal?: FormUiPartConfig<FormOverlayUi>
  drawer?: FormUiPartConfig<FormOverlayUi>
  fullscreen?: FormUiPartConfig<FormOverlayUi>
  /** Form page rendered by `FormPage` and its parts. */
  page?: FormPageUiConfig
}
