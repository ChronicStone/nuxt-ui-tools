import { useNuxtApp } from 'nuxt/app'
import { computed, shallowRef, toValue } from 'vue'
import type { ComputedRef, MaybeRefOrGetter } from 'vue'

import type {
  InferResponsiveValue,
  ResponsiveTransformResult,
  ResponsiveTransformKey,
  ResponsiveValueInput,
  ResponsiveTransformer,
} from '../types/responsive'
import { isFunction, isObject, isString } from '../utils/predicate'
import { getOrderedBreakpointKeys, resolveResponsiveValueAtBreakpoint } from '../utils/responsive'
import type { ResponsiveRuntimeValue, ViewportLike } from '../utils/responsive'

export function getResponsiveValue<TValue extends ResponsiveValueInput>(
  value: TValue,
): InferResponsiveValue<TValue> | null
export function getResponsiveValue<
  TTransform extends ResponsiveTransformKey | ResponsiveTransformer<ResponsiveRuntimeValue>,
>(value: string, transform: TTransform): ResponsiveTransformResult<TTransform> | null
export function getResponsiveValue(
  value: ResponsiveValueInput,
  transform?: ResponsiveTransformKey | ResponsiveTransformer<ResponsiveRuntimeValue>,
): ResponsiveValueInput | ResponsiveRuntimeValue {
  const resolvedValue = unwrapResponsiveValue(value)
  const viewport = useCurrentViewport()
  const breakpointKeys = getOrderedBreakpointKeys(viewport)
  const context = {
    belowFirstBreakpoint: isBelowFirstBreakpoint(viewport, breakpointKeys),
    breakpoint: viewport.breakpoint.value,
    breakpointKeys,
  }

  if (!isString(resolvedValue)) {
    return resolveResponsiveValueAtBreakpoint(resolvedValue, context)
  }
  if (transform === undefined) {
    return resolveResponsiveValueAtBreakpoint(resolvedValue, context)
  }

  return resolveResponsiveValueAtBreakpoint(resolvedValue, context, transform)
}

export function useResponsiveValue<TValue extends ResponsiveValueInput>(
  value: MaybeRefOrGetter<TValue>,
): ComputedRef<InferResponsiveValue<TValue> | null>
export function useResponsiveValue<
  TTransform extends ResponsiveTransformKey | ResponsiveTransformer<ResponsiveRuntimeValue>,
>(
  value: MaybeRefOrGetter<string>,
  transform: TTransform,
): ComputedRef<ResponsiveTransformResult<TTransform> | null>
export function useResponsiveValue(
  value: MaybeRefOrGetter<ResponsiveValueInput>,
  transform?: ResponsiveTransformKey | ResponsiveTransformer<ResponsiveRuntimeValue>,
): ComputedRef<ResponsiveValueInput | ResponsiveRuntimeValue> {
  return computed(() => {
    const resolvedValue = unwrapResponsiveValue(toValue(value))
    if (!isString(resolvedValue)) {
      return getResponsiveValue(resolvedValue)
    }
    if (transform === undefined) {
      return getResponsiveValue(resolvedValue)
    }

    return getResponsiveValue(resolvedValue, transform)
  })
}

function unwrapResponsiveValue(value: ResponsiveValueInput): string | number | boolean {
  let currentValue = value

  while (isResponsiveValueGetter(currentValue)) {
    currentValue = currentValue()
  }

  return currentValue
}

function isResponsiveValueGetter<T>(value: T): value is T & (() => ResponsiveValueInput) {
  return isFunction(value)
}

/**
 * The viewport's smallest bucket starts at 1px and runs up to the second breakpoint, so a width
 * under the first breakpoint's threshold (640px for `sm`) is only told apart by the window width.
 * The width is a shared reactive ref so a resize across the threshold recomputes the values.
 */
const windowWidth = shallowRef<number | null>(null)
let watchingWindowWidth = false

function readWindowWidth(): number | null {
  if (typeof window === 'undefined') {
    return null
  }
  if (!watchingWindowWidth) {
    watchingWindowWidth = true
    window.addEventListener('resize', () => {
      windowWidth.value = window.innerWidth
    })
  }
  windowWidth.value = window.innerWidth
  return windowWidth.value
}

function isBelowFirstBreakpoint(viewport: ViewportLike, breakpointKeys: string[]): boolean {
  const [first] = breakpointKeys
  if (first === undefined || viewport.breakpoint.value !== first) {
    return false
  }
  const width = readWindowWidth()
  const threshold = viewport.queries.value[first]?.size
  return width !== null && threshold !== undefined && width < threshold
}

function useCurrentViewport(): ViewportLike {
  const nuxtApp = useNuxtApp()
  if (!hasViewport(nuxtApp)) {
    throw new Error('nuxt-viewport is required to resolve responsive values')
  }

  return nuxtApp.$viewport
}

function hasViewport<T>(value: T): value is T & { $viewport: ViewportLike } {
  return isObject(value) && '$viewport' in value
}
