import { nextTick, ref } from 'vue'

import type { FormFocusRequest, FormValidationError } from '../types'
import {
  findFocusableElement,
  focusFirstInvalidFormField,
  focusFormField,
  focusFormFieldElement,
  normalizeFormFocusPath,
} from '../utils/focus'

export function useFormFocus(params: { getErrors: () => readonly FormValidationError[] }) {
  const fieldElements = new Map<string, HTMLElement>()
  const request = ref<FormFocusRequest | null>(null)
  let sequence = 0

  function registerField(path: string | readonly string[], element: HTMLElement) {
    const key = normalizeFormFocusPath(path)
    fieldElements.set(key, element)
    if (request.value?.path === key) {
      void focusFormFieldElement(element)
    }

    return () => {
      if (fieldElements.get(key) === element) {
        fieldElements.delete(key)
      }
    }
  }

  async function focusField(
    path: string | readonly string[],
    options: { whenReady?: boolean } = {},
  ) {
    await nextTick()
    const key = normalizeFormFocusPath(path)
    sequence += 1
    request.value = { path: key, sequence }
    await nextTick()
    const focused =
      (await focusFormFieldElement(fieldElements.get(key) ?? null)) || (await focusFormField(path))
    if (focused) {
      return true
    }
    const registered = fieldElements.get(key)
    if (options.whenReady && registered && !findFocusableElement(registered)) {
      focusWhenReady(registered)
      return false
    }
    if (!import.meta.client) {
      return false
    }

    await waitForFocusRequest()
    const element = fieldElements.get(key)
    return Boolean(document.activeElement && element?.contains(document.activeElement))
  }

  async function focusFirstInvalid(errors?: readonly FormValidationError[]) {
    await nextTick()
    const resolvedErrors = errors ?? params.getErrors()
    for (const error of resolvedErrors) {
      const focused = await focusField(error.path)
      if (focused) {
        return true
      }
    }

    return focusFirstInvalidFormField(resolvedErrors)
  }

  return {
    focusField,
    focusFirstInvalid,
    registerField,
    request,
  }
}

const READY_WAIT_MS = 5000

/** Focuses a field once it can take focus (enabled), unless focus moved elsewhere meanwhile. */
function focusWhenReady(element: HTMLElement) {
  if (typeof MutationObserver === 'undefined') return
  const startFocus = element.ownerDocument.activeElement
  const observer = new MutationObserver(() => {
    if (element.ownerDocument.activeElement !== startFocus || !element.isConnected) {
      stop()
      return
    }
    if (!findFocusableElement(element)) return
    stop()
    void focusFormFieldElement(element)
  })
  const timer = setTimeout(stop, READY_WAIT_MS)
  function stop() {
    observer.disconnect()
    clearTimeout(timer)
  }
  observer.observe(element, {
    attributeFilter: ['disabled', 'aria-disabled', 'data-disabled'],
    attributes: true,
    childList: true,
    subtree: true,
  })
}

function waitForFocusRequest() {
  return new Promise<void>((resolve) => setTimeout(resolve, 160))
}
