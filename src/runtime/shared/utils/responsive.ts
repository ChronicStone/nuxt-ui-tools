import type {
  InferResponsiveValue,
  ResponsiveBreakpointContext,
  ResponsiveTransformKey,
  ResponsiveTransformResult,
  ResponsiveTransformer,
  ResponsiveValueInput,
} from '../types/responsive'
import { isFunction, isString } from './predicate'

export type ResponsiveRuntimeValue = string | number | boolean | object | null
type ResponsiveTransform = ResponsiveTransformKey | ResponsiveTransformer<ResponsiveRuntimeValue>

export interface ViewportLike {
  breakpoint: { value: string }
  queries: { value: Record<string, { size: number }> }
}

/**
 * Resolves a responsive string (`'1 md:2 xl:4'`) for every breakpoint.
 *
 * A bare token is the base value (no breakpoint): it applies everywhere until a prefixed token
 * overrides it. A prefixed token applies from its breakpoint up, like Tailwind: `'1 sm:2'` is 1
 * below `sm` and 2 from `sm` up. The first breakpoint's own token is skipped when
 * `belowFirstBreakpoint` is set, because the viewport's smallest bucket also covers widths under
 * that breakpoint's threshold.
 */
export function parseResponsiveValue(
  value: string,
  breakpointKeys: string[],
  options: { belowFirstBreakpoint?: boolean } = {},
): Record<string, string | null> {
  let base: string | null = null
  const byBreakpoint = new Map<string, string>()

  for (const token of value.trim().split(/\s+/u).filter(Boolean)) {
    const separatorIndex = token.indexOf(':')

    if (separatorIndex === -1) {
      base ??= token
      continue
    }

    const breakpoint = token.slice(0, separatorIndex)
    if (!byBreakpoint.has(breakpoint)) {
      byBreakpoint.set(breakpoint, token.slice(separatorIndex + 1))
    }
  }

  const resolved: Record<string, string | null> = {}
  let current = base

  breakpointKeys.forEach((breakpoint) => {
    current = byBreakpoint.get(breakpoint) || current
    resolved[breakpoint] = current
  })

  const [first] = breakpointKeys
  if (options.belowFirstBreakpoint && first !== undefined) {
    resolved[first] = base
  }

  return resolved
}

export function resolveResponsiveValueAtBreakpoint<TValue extends ResponsiveValueInput>(
  value: TValue,
  context: ResponsiveBreakpointContext,
): InferResponsiveValue<TValue> | null
export function resolveResponsiveValueAtBreakpoint<TTransform extends ResponsiveTransform>(
  value: string,
  context: ResponsiveBreakpointContext,
  transform: TTransform,
): ResponsiveTransformResult<TTransform> | null
export function resolveResponsiveValueAtBreakpoint(
  value: ResponsiveValueInput,
  context: ResponsiveBreakpointContext,
  transform?: ResponsiveTransform,
): ResponsiveValueInput | ResponsiveRuntimeValue {
  if (!isString(value)) {
    return value
  }

  const resolvedValue =
    parseResponsiveValue(value, context.breakpointKeys, {
      belowFirstBreakpoint: context.belowFirstBreakpoint,
    })[context.breakpoint] ?? null
  if (resolvedValue === null) {
    return null
  }

  return transformResponsiveValue(resolvedValue, transform)
}

export function getOrderedBreakpointKeys(viewport: ViewportLike): string[] {
  return Object.entries(viewport.queries.value)
    .sort(([, leftQuery], [, rightQuery]) => leftQuery.size - rightQuery.size)
    .map(([breakpoint]) => breakpoint)
}

function transformResponsiveValue(
  value: string,
  transform?: ResponsiveTransform,
): ResponsiveRuntimeValue {
  if (transform === undefined || transform === 'string') {
    return value
  }
  if (isResponsiveTransformer(transform)) {
    return transform(value)
  }
  if (transform === 'boolean') {
    return value === 'true'
  }
  if (transform === 'integer') {
    return Number.parseInt(value, 10)
  }
  if (transform === 'float') {
    return Number.parseFloat(value)
  }
  if (transform === 'grid-cols') {
    return `grid-template-columns: repeat(${value}, minmax(0, 1fr))`
  }
  if (transform === 'grid-rows') {
    return `grid-template-rows: repeat(${value}, minmax(0, 1fr))`
  }
  if (transform === 'col') {
    return `grid-column: span ${value} / span ${value}`
  }
  if (transform === 'row') {
    return `grid-row: span ${value} / span ${value}`
  }
  if (transform === 'maxWidth') {
    return `max-width: ${value}`
  }

  return `max-height: ${value}`
}

function isResponsiveTransformer<T>(
  value: T,
): value is T & ResponsiveTransformer<ResponsiveRuntimeValue> {
  return isFunction(value)
}
