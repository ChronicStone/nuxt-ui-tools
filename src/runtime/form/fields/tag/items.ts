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

/** Splits typed or pasted text into the texts of its tags, dropping blank parts. */
export function splitTagText(text: string): string[] {
  return text
    .split(TAG_SEPARATOR)
    .map((part) => part.trim())
    .filter(Boolean)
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
