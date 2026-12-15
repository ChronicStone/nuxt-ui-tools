import type { FormValidationError } from '../types'
import { isString } from './predicate'

// An element taken out of the tab order (`tabindex="-1"`, such as a field's language tabs on its
// label row) never takes the field's focus: the control does.
const focusableSelector = [
  'input:not([disabled]):not([type="hidden"]):not([tabindex="-1"])',
  'textarea:not([disabled]):not([tabindex="-1"])',
  'select:not([disabled]):not([tabindex="-1"])',
  'button:not([disabled]):not([tabindex="-1"])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export function normalizeFormFocusPath(path: string | readonly string[]) {
  return isString(path) ? path : path.join('.')
}

export async function focusFormField(path: string | readonly string[]) {
  if (!import.meta.client) {
    return false
  }

  const fieldElement = findFieldElement(normalizeFormFocusPath(path))
  return focusFormFieldElement(fieldElement)
}

export async function focusFormFieldElement(fieldElement: HTMLElement | null) {
  const focusableElement = fieldElement ? findFocusableElement(fieldElement) : null
  if (!fieldElement || !focusableElement) {
    return false
  }

  focusableElement.focus({ preventScroll: true })
  fieldElement.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
  await waitForFocusSettle()

  return focusableElement.ownerDocument.activeElement === focusableElement
}

export async function focusFirstInvalidFormField(errors: readonly FormValidationError[]) {
  for (const error of errors) {
    const focused = await focusFormField(error.path)
    if (focused) {
      return true
    }
  }

  return false
}

function findFieldElement(path: string) {
  return (
    [...document.querySelectorAll<HTMLElement>('[data-form-field]')].find(
      (element) => element.dataset.formField === path,
    ) ?? null
  )
}

export function findFocusableElement(element: HTMLElement) {
  if (element.matches(focusableSelector) && isFocusableElement(element)) {
    return element
  }

  return (
    [...element.querySelectorAll<HTMLElement>(focusableSelector)].find(isFocusableElement) ?? null
  )
}

function isFocusableElement(element: HTMLElement) {
  if (element.hasAttribute('disabled')) {
    return false
  }
  if (element.getAttribute('aria-hidden') === 'true') {
    return false
  }
  return true
}

function waitForFocusSettle() {
  return new Promise<void>((resolve) => window.setTimeout(resolve, 120))
}
