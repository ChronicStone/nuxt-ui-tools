import { computed, unref } from 'vue'
import type { MaybeRef, Ref } from 'vue'

import type { UiToolsDirection, UiToolsLocale } from '#ui-tools/i18n/types'
import { getObjectProperty } from '#ui-tools/shared/utils/object'
import { isString } from '#ui-tools/shared/utils/predicate'

export type UiToolsTranslatorOption = Record<string, string | number>
export type UiToolsTranslator = (path: string, option?: UiToolsTranslatorOption) => string

export interface UiToolsLocaleContext<TMessages> {
  locale: Ref<UiToolsLocale<TMessages>>
  lang: Ref<string>
  dir: Ref<UiToolsDirection>
  code: Ref<string>
  t: UiToolsTranslator
}

export function translateUiToolsMessage<TMessages>(
  path: string,
  option: UiToolsTranslatorOption | undefined,
  locale: UiToolsLocale<TMessages>,
) {
  const found = getObjectProperty(locale.messages, path)

  if (!isString(found)) {
    return path
  }

  const message = pickPluralForm(found, option?.count, locale.code)

  return message.replaceAll(/\{(\w+)\}/gu, (_, key: string) => `${option?.[key] ?? `{${key}}`}`)
}

export function buildUiToolsTranslator<TMessages>(
  locale: MaybeRef<UiToolsLocale<TMessages>>,
): UiToolsTranslator {
  return (path, option) => translateUiToolsMessage(path, option, unref(locale))
}

export function buildUiToolsLocaleContext<TMessages>(
  locale: MaybeRef<UiToolsLocale<TMessages>>,
): UiToolsLocaleContext<TMessages> {
  const localeRef = computed(() => unref(locale))

  return {
    code: computed(() => unref(locale).code),
    dir: computed(() => unref(locale).dir),
    lang: computed(() => unref(locale).name),
    locale: localeRef,
    t: buildUiToolsTranslator(locale),
  }
}

/**
 * `'{count} ligne | {count} lignes'`: the first form when the locale calls `count` singular
 * (French 0 and 1, English 1), the last one otherwise. A message without ` | ` is used as is.
 */
function pickPluralForm(message: string, count: string | number | undefined, code: string) {
  if (!message.includes(' | ')) return message
  const forms = message.split(' | ')
  const value = Number(count)
  if (count === undefined || !Number.isFinite(value)) return forms.at(-1)!
  return pluralRules(code).select(value) === 'one' ? forms[0]! : forms.at(-1)!
}

/** `pt_BR` and other non-BCP 47 codes make `Intl.PluralRules` throw: retry with a dash, then English. */
function pluralRules(code: string) {
  for (const candidate of [code, code.replace('_', '-')]) {
    try {
      return new Intl.PluralRules(candidate)
    } catch {}
  }
  return new Intl.PluralRules('en')
}
