import type {
  FormField,
  FormObject,
  FormPageSection,
  FormPageSectionEntry,
  FormPageSectionState,
  FormPageSectionStatus,
  FormRuntime,
  FormText,
  FormValue,
} from '../types'
import { createFormFieldInstance } from './field-instance'
import { getPathValue, isRecord } from './path'
import { isBoolean, isFunction, isNumber, isString } from './predicate'
import {
  fieldPath,
  getArrayItemFields,
  getChildFields,
  getSchemaFields,
  isArrayField,
  isEmptyValue,
  isFlatPassthroughField,
  isObjectContainerField,
  resolveRequired,
} from './state'
import { resolveFormText } from './text'

interface FormPageLeaf {
  field: FormField
  path: readonly string[]
  /** True for a field of an array item, which never makes its section required. */
  item: boolean
}

/**
 * Whether a section in this status keeps the form from being submitted. Typed over every status,
 * so adding one forces a choice here.
 */
const BLOCKS_SUBMIT: Record<FormPageSectionStatus, boolean> = {
  complete: false,
  invalid: true,
  optional: false,
  pending: true,
}

/** Pairs each section of a page schema with the card `defineFormPageSchema` generated for it. */
export function getFormPageSections(schema: FormValue): readonly FormPageSectionEntry[] {
  if (!isRecord(schema) || !Array.isArray(schema.sections)) {
    return []
  }
  const cards = getSchemaFields(schema)
  return schema.sections.filter(isFormPageSection).flatMap((section) => {
    const card = cards.find((field) => field.key === section.key)
    return card ? [{ card, section }] : []
  })
}

/** Resolved heading of the page navigation. */
export function getFormPageNavigationTitle(schema: FormValue) {
  if (!isRecord(schema) || !isRecord(schema.navigation)) {
    return undefined
  }
  const { title } = schema.navigation
  return isFormText(title) ? resolveFormText(title) : undefined
}

/** The `asideColumn` widths of a page schema, or undefined when it sets none. */
export function getFormPageAsideColumn(schema: FormValue) {
  if (!isRecord(schema) || !isRecord(schema.asideColumn)) {
    return undefined
  }
  const { mainMin, width } = schema.asideColumn
  return {
    mainMin: isString(mainMin) ? mainMin : undefined,
    width: isString(width) ? width : undefined,
  }
}

/**
 * Number of visible sections the navigation needs to show. Zero, the default, shows it whatever
 * the number of sections; anything that is not a count above one means the same.
 */
export function getFormPageNavigationMinSections(schema: FormValue) {
  if (!isRecord(schema) || !isRecord(schema.navigation)) {
    return 0
  }
  const { minSections } = schema.navigation
  return isNumber(minSections) && minSections > 1 ? Math.trunc(minSections) : 0
}

/** True while the section's `condition` lets it render. */
export function isFormPageSectionVisible(entry: FormPageSectionEntry, runtime: FormRuntime) {
  return !hasCondition(entry.card) || runtime.shouldRender(entry.card, [entry.card.key])
}

/**
 * Where a section stands, from what it shows and what it still misses. An optional section nothing
 * was entered in is `optional`, not `pending`: the user has nothing to do there.
 */
export function resolveFormPageSectionStatus(params: {
  /** The section shows a validation error, which needs the user to leave a field or submit. */
  invalid: boolean
  /** Number of required fields without a value. */
  missing: number
  optional: boolean
  /** The user entered a value, or the form input brought one. Only read for an optional section. */
  provided: boolean
}): FormPageSectionStatus {
  if (params.invalid) return 'invalid'
  if (params.missing > 0) return 'pending'
  if (params.optional && !params.provided) return 'optional'
  return 'complete'
}

/** True while the section keeps the form from being submitted: the sections left to complete. */
export function isFormPageSectionBlocking(section: Pick<FormPageSectionState, 'status'>) {
  return BLOCKS_SUBMIT[section.status]
}

/**
 * Live state of one visible section: what it still misses, whether it shows errors, and what
 * changed since the baseline.
 */
export function resolveFormPageSectionState(params: {
  entry: FormPageSectionEntry
  index: number
  runtime: FormRuntime
  /** Input the form was opened with: a value it provides counts as filled in. */
  input: FormObject | undefined
  /** False when the validation mode does not enforce required fields. */
  requiredEnforced: boolean
}): FormPageSectionState {
  const { entry, runtime } = params
  const leaves = collectVisibleLeaves(entry.section.fields, [], runtime)
  const paths = leaves.map((leaf) => leaf.path.join('.'))
  const contains = (candidate: string) => paths.some((path) => isPathWithin(candidate, path))
  const dirtyPaths = runtime.dirtyPaths.value.filter(contains)
  const invalid = runtime.errors.value.some((error) => contains(error.path))
  const required = params.requiredEnforced
    ? leaves.filter((leaf) => isRequiredLeaf(leaf, runtime))
    : []
  const missing = required.filter((leaf) => isEmptyLeaf(leaf, runtime.getValue(leaf.path))).length
  const optional = entry.section.optional ?? required.every((leaf) => leaf.item)
  const provided =
    optional && leaves.some((leaf) => isProvided(leaf, runtime, dirtyPaths, params.input))

  return {
    aside: entry.section.aside === true,
    description: resolveFormText(entry.section.description),
    dirty: dirtyPaths.length > 0,
    icon: entry.section.icon,
    dirtyPaths,
    index: params.index,
    key: entry.section.key,
    label: resolveFormText(entry.section.label) ?? entry.section.key,
    missing,
    optional,
    required: required.length,
    span: resolveFormPageSectionSpan(entry.section.span),
    status: resolveFormPageSectionStatus({ invalid, missing, optional, provided }),
  }
}

/** Columns a section takes out of twelve: a whole number from 1 to 12, the full row otherwise. */
export function resolveFormPageSectionSpan(value: FormValue) {
  return isNumber(value) && value >= 1 ? Math.min(12, Math.trunc(value)) : 12
}

/**
 * Stateful fields of a section that render now, with containers flattened. An array counts as a
 * field, and the fields of each of its items follow it.
 */
function collectVisibleLeaves(
  fields: readonly FormField[],
  parentPath: readonly string[],
  runtime: FormRuntime,
  item = false,
): readonly FormPageLeaf[] {
  return fields.flatMap((field) => {
    if (field.ignore === true) {
      return []
    }
    const path = fieldPath(parentPath, field)
    if (hasCondition(field) && !runtime.shouldRender(field, path)) {
      return []
    }
    if (createFormFieldInstance(field).state.is('stateless')) {
      return []
    }
    if (isFlatPassthroughField(field)) {
      return collectVisibleLeaves(getChildFields(field), parentPath, runtime, item)
    }
    if (isObjectContainerField(field)) {
      return collectVisibleLeaves(getChildFields(field), path, runtime, item)
    }
    if (isArrayField(field)) {
      return [{ field, item, path }, ...collectArrayItemLeaves(field, path, runtime)]
    }
    return [{ field, item, path }]
  })
}

function collectArrayItemLeaves(
  field: FormField,
  path: readonly string[],
  runtime: FormRuntime,
): readonly FormPageLeaf[] {
  const items = runtime.getValue(path)
  if (!Array.isArray(items)) {
    return []
  }
  return items.flatMap((value: FormValue, index) =>
    isRecord(value)
      ? collectVisibleLeaves(
          getArrayItemFields(field, value),
          [...path, String(index)],
          runtime,
          true,
        )
      : [],
  )
}

function isRequiredLeaf(leaf: FormPageLeaf, runtime: FormRuntime) {
  const required = Object.getOwnPropertyDescriptor(leaf.field, 'required')?.value
  if (isBoolean(required)) {
    return required
  }
  const validation = Object.getOwnPropertyDescriptor(leaf.field, 'validation')?.value
  if (!isFunction(required) && !isRecord(validation)) {
    return false
  }
  return resolveRequired(leaf.field, runtime.getFieldCallbackParams(leaf.path, leaf.field)) === true
}

/** A value the user entered, or one the form input brought: defaults alone do not count. */
function isProvided(
  leaf: FormPageLeaf,
  runtime: FormRuntime,
  dirtyPaths: readonly string[],
  input: FormObject | undefined,
) {
  if (isEmptyLeaf(leaf, runtime.getValue(leaf.path))) {
    return false
  }
  const path = leaf.path.join('.')
  return (
    dirtyPaths.some((dirtyPath) => isPathWithin(dirtyPath, path)) ||
    !isEmptyLeaf(leaf, getPathValue(input ?? {}, leaf.path))
  )
}

/** Whether a field holds no value: its own `empty` predicate when it has one, the generic check otherwise. */
function isEmptyLeaf(leaf: FormPageLeaf, value: FormValue) {
  const empty = Object.getOwnPropertyDescriptor(leaf.field, 'empty')?.value
  return isFunction(empty) ? empty(value) === true : isEmptyValue(value)
}

function hasCondition(field: FormField) {
  return isFunction(Object.getOwnPropertyDescriptor(field, 'condition')?.value)
}

function isPathWithin(path: string, scope: string) {
  return path === scope || path.startsWith(`${scope}.`)
}

function isFormPageSection(value: FormValue): value is FormPageSection {
  return (
    isRecord(value) && isString(value.key) && isFormText(value.label) && Array.isArray(value.fields)
  )
}

function isFormText(value: FormValue): value is FormText {
  return isString(value) || isNumber(value) || isFunction(value)
}
