import type { FormTagItem } from './types'

/** Characters that end a tag while typing or split a pasted list: comma, semicolon, line breaks, tabs. */
const TAG_SEPARATOR = /[,;\n\r\t]+/u
const EMAIL_PATTERN = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/u

/** How one tag value is cleaned and checked, resolved from the field's `item`. */
export interface TagItemRules {
  /** The stored value for a typed text, or `null` when the text makes no tag. */
  normalize: (raw: string) => string | null
  /** The message of an invalid value, or `null` when it is valid. */
  validate: (value: string) => string | null
}

export interface TagItemMessages {
  /** Message of a value the `email` format refuses. */
  email: string
}

/** Builds the rules of one tag value: the format first, then the field's own normalize and check. */
export function resolveTagItemRules(
  item: FormTagItem | undefined,
  messages: TagItemMessages,
): TagItemRules {
  const email = item?.format === 'email'
  return {
    normalize(raw) {
      let value = raw.trim()
      if (email) value = value.replace(/^mailto:/iu, '').toLowerCase()
      if (!value) return null
      if (!item?.normalize) return value
      const normalized = item.normalize(value)
      return normalized?.trim() ? normalized.trim() : null
    },
    validate(value) {
      if (email && !EMAIL_PATTERN.test(value)) return messages.email
      const result = item?.validate?.(value)
      return result === undefined || result === true ? null : result
    },
  }
}

/**
 * Checks one value against the item field's validators, the native Regle rules of a form field:
 * an inline rule returns a boolean or `{ $valid }`, a rule from `@regle/rules` runs with `exec` and
 * names its `message`. Async rules are left to the form's own validation. Returns the first message,
 * or `null` when every rule passes.
 */
export function checkTagValidators(
  validators: Readonly<Record<string, unknown>>,
  value: string,
  fallback: string,
): string | null {
  for (const rule of Object.values(validators)) {
    const result = runTagRule(rule, value)
    if (result === undefined || isValidResult(result)) continue
    return ruleMessage(rule, value) ?? fallback
  }
  return null
}

function runTagRule(rule: unknown, value: string): unknown {
  if (
    rule !== null &&
    typeof rule === 'object' &&
    'exec' in rule &&
    typeof rule.exec === 'function'
  ) {
    return settled(rule.exec(value))
  }
  if (typeof rule === 'function') return settled(rule(value))
  return undefined
}

/** A pending result is no verdict yet: the form's validation awaits it. */
function settled(result: unknown) {
  return result instanceof Promise ? undefined : result
}

function isValidResult(result: unknown) {
  if (typeof result === 'boolean') return result
  if (result !== null && typeof result === 'object' && '$valid' in result)
    return result.$valid === true
  return true
}

function ruleMessage(rule: unknown, value: string) {
  if (rule === null || typeof rule !== 'object' || !('message' in rule)) return undefined
  const { message } = rule
  const text = typeof message === 'function' ? message({ $params: [], $value: value }) : message
  const first = Array.isArray(text) ? text[0] : text
  return typeof first === 'string' && first ? first : undefined
}

/** Splits typed or pasted text into the texts of its tags, dropping blank parts. */
export function splitTagText(text: string): string[] {
  return text
    .split(TAG_SEPARATOR)
    .map((part) => part.trim())
    .filter(Boolean)
}

export interface TypedTags {
  /** Parts a separator closed, trimmed, empty ones dropped. */
  complete: string[]
  /** Text after the last separator, still being typed. */
  rest: string
}

/**
 * Splits text typed into the input: each part a separator closes is a tag to add, and what follows
 * the last separator is still being typed.
 */
export function splitTypedTags(text: string): TypedTags {
  const parts = text.split(TAG_SEPARATOR)
  const rest = parts.pop() ?? ''
  return { complete: parts.map((part) => part.trim()).filter(Boolean), rest: rest.trimStart() }
}

/** True when the text holds a separator, so pasting it makes several tags. */
export function hasTagSeparator(text: string) {
  return TAG_SEPARATOR.test(text)
}

export interface AddTagsParams {
  normalize: TagItemRules['normalize']
  /** Most tags the field holds. */
  max?: number
  /** Keeps only the values it accepts, such as option values when custom values are refused. */
  accept?: (value: string) => boolean
}

export interface AddTagsResult {
  /** The field value after the addition. */
  values: string[]
  /** Values added, in order. */
  added: string[]
  /** Texts not added: blank, duplicate, refused, or over `max`. */
  skipped: string[]
}

/**
 * Adds texts to a tag list: each is normalized, then dropped when blank, already present (after
 * normalization), refused, or over `max`.
 */
export function addTags(
  current: readonly string[],
  texts: readonly string[],
  params: AddTagsParams,
): AddTagsResult {
  const values = [...current]
  const present = new Set(values)
  const added: string[] = []
  const skipped: string[] = []
  for (const text of texts) {
    const value = params.normalize(text)
    const full = params.max !== undefined && values.length >= params.max
    if (value === null || present.has(value) || full || params.accept?.(value) === false) {
      skipped.push(text)
      continue
    }
    present.add(value)
    values.push(value)
    added.push(value)
  }
  return { added, skipped, values }
}

export interface InvalidTag {
  value: string
  index: number
  message: string
}

/** Every invalid value of a tag list with its message, in order. */
export function findInvalidTags(
  values: readonly string[],
  validate: TagItemRules['validate'],
): InvalidTag[] {
  const invalid: InvalidTag[] = []
  values.forEach((value, index) => {
    const message = validate(value)
    if (message !== null) invalid.push({ index, message, value })
  })
  return invalid
}

/** Lowercased text without accents, so a search matches « Société » with « societe ». */
export function foldTagSearch(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

export interface TagRowMeasure {
  /** Width the tags and the input share on the line. */
  available: number
  /** Width of each tag, in order. */
  tags: readonly number[]
  /** Space between two items of the line. */
  gap: number
  /** Width of the `+N` tag. */
  more: number
  /** Width the input keeps so it stays usable. */
  input: number
  /** Narrowest a lone first tag may be truncated to before it is hidden too. */
  minTag: number
}

export interface TagRowFit {
  /** How many tags show on the line; the others are counted in `+N`. */
  count: number
  /** Width the first tag is truncated to, when only it shows and it is too long. */
  firstMax?: number
}

/** How many tags fit on one line next to the `+N` tag and the input. */
export function fitTagRow(measure: TagRowMeasure): TagRowFit {
  const { available, gap, input, more, tags } = measure
  const all = tags.reduce((sum, width) => sum + width + gap, 0) + input
  if (all <= available) return { count: tags.length }
  const rest = gap + more + gap + input
  let used = 0
  let count = 0
  for (const width of tags) {
    if (used + width + rest > available) break
    used += width + gap
    count += 1
  }
  if (count > 0 || !tags.length) return { count }
  const firstMax = Math.floor(available - rest)
  return firstMax >= measure.minTag ? { count: 1, firstMax } : { count: 0 }
}
