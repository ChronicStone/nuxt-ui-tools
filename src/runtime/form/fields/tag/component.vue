<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import UTooltip from '@nuxt/ui/components/Tooltip.vue'
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import type { VNodeChild } from 'vue'

import { useUiToolsLocale } from '../../../i18n/use-locale'
import FormFieldRenderer from '../../components/renderer/form-field-renderer.vue'
import FormFieldShell from '../../components/renderer/form-field-shell.vue'
import FormOptionToken from '../../components/utils/form-option-token.vue'
import { useFieldControl } from '../../composables/use-field-control'
import type {
  FormControlSize,
  FormField,
  FormOptionValueRenderContext,
  FormTagField,
  FormValue,
  ResolvedFormOption,
} from '../../types'
import { applyTextMask } from '../../utils/mask'
import type { FormTextMask } from '../../utils/mask'
import { formOptionKey } from '../../utils/options'
import { isRecord } from '../../utils/path'
import { isFunction, isNumber, isString } from '../../utils/predicate'
import { mergeFormUiClass } from '../../utils/ui'
import { provideFormTextPick } from '../text/pick'
import TagItemScope from './item-scope.vue'
import {
  addTags,
  checkTagValidators,
  findInvalidTags,
  foldTagSearch,
  hasTagSeparator,
  resolveTagItemRules,
  splitTagText,
  splitTypedTags,
} from './items'

const props = defineProps<{
  field: FormTagField
  path: readonly string[]
}>()

/** Narrowest the item's field gets while it is empty: a few characters, like a short tag. */
const ITEM_MIN_WIDTH = 64
const FOCUS_WAIT_MS = 2000

/**
 * The tags, the « + » button and the item's field share one height, one step under the form's
 * controls: the item's field is drawn at that size and held to the same height.
 */
const ROW: Record<FormControlSize, { item: FormControlSize; height: string; field: string }> = {
  lg: { field: '[&_[data-slot=base]]:h-8 [&_[data-slot=base]]:py-0', height: 'h-8', item: 'md' },
  md: { field: '[&_[data-slot=base]]:h-7 [&_[data-slot=base]]:py-0', height: 'h-7', item: 'sm' },
  sm: { field: '[&_[data-slot=base]]:h-6 [&_[data-slot=base]]:py-0', height: 'h-6', item: 'xs' },
  xl: { field: '[&_[data-slot=base]]:h-9 [&_[data-slot=base]]:py-0', height: 'h-9', item: 'lg' },
  xs: { field: '[&_[data-slot=base]]:h-6 [&_[data-slot=base]]:py-0', height: 'h-6', item: 'xs' },
}
const TAG = 'max-w-full min-w-0 shrink-0 gap-0.5 py-0 ps-2 pe-0.5'
const TAG_DELETE =
  'inline-flex size-5 shrink-0 items-center justify-center rounded-sm opacity-60 outline-none hover:bg-current/10 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-primary'
const ADD =
  'w-9.5 shrink-0 justify-center border border-dashed border-accented p-0 text-muted hover:border-solid hover:text-default'
/** The menu of the item's field lists whole suggestions, wider than the short field it opens from. */
const ITEM_MENU = 'w-auto min-w-72 max-w-[min(28rem,calc(100vw-2rem))]'

const { t } = useUiToolsLocale()
const { controlProps, controlSize, disabled, fieldProps, form, handleBlur, options, placeholder } =
  useFieldControl(
    () => props.field,
    () => props.path,
    { omit: ['allowCustom', 'max'] },
  )

/** The row: the tags, then « + » or the item's field. */
const root = ref<HTMLElement | null>(null)
/** The « + » button, focused again once a value is added. */
const addButton = ref<{ $el: HTMLElement } | null>(null)
/** The item's field and the hidden copy of its text that sizes it. */
const itemWrap = ref<HTMLElement | null>(null)
const mirror = ref<HTMLElement | null>(null)
const itemWidth = ref<number>(ITEM_MIN_WIDTH)
/** The item's field shows in place of « + », for the next value. */
const adding = ref<boolean>(false)
/** Options picked or seen for the values the field holds, so a tag keeps its label. */
const knownOptions = shallowRef<ReadonlyMap<string, ResolvedFormOption>>(new Map())

const row = computed(() => ROW[controlSize.value])
const values = computed<readonly string[]>(() => {
  const value = form.getValue(props.path)
  return Array.isArray(value) ? value.filter(isString) : []
})
const rules = computed(() =>
  resolveTagItemRules(props.field.item, { email: t('form.validation.tagEmail') }),
)
const max = computed<number | undefined>(() => {
  const value = fieldProps.value.max
  return isNumber(value) && value > 0 ? value : undefined
})
const full = computed<boolean>(() => max.value !== undefined && values.value.length >= max.value)
const allowCustom = computed<boolean>(() => fieldProps.value.allowCustom !== false)
const hasOptions = computed<boolean>(
  () => Object.getOwnPropertyDescriptor(props.field, 'options')?.value !== undefined,
)
const canAdd = computed<boolean>(() => !disabled.value && !full.value)
type ValueRender = (context: FormOptionValueRenderContext) => VNodeChild
// SAFETY: a tag only renders an option this field or its item's field resolved.
const renderValue = computed(() => props.field.renderValue as ValueRender | undefined)

/**
 * The field the next value is typed in: the item's own, or a text field with this field's options
 * and dependencies. It holds its text next to this field's value, out of the output.
 */
const itemField = computed<FormField>(() => {
  const own = props.field.item?.field
  const base: FormValue = own ?? {
    dependencies: Object.getOwnPropertyDescriptor(props.field, 'dependencies')?.value,
    options: Object.getOwnPropertyDescriptor(props.field, 'options')?.value,
    props: {
      icon: fieldProps.value.icon,
      inputType: props.field.item?.format === 'email' ? 'email' : 'text',
    },
    renderOption: props.field.renderOption,
    type: 'text',
  }
  const record = isRecord(base) ? base : {}
  const ownProps = isRecord(record.props) ? record.props : {}
  // A field with suggestions opens its menu from its start edge, wide enough for whole suggestions.
  const menu =
    record.options === undefined
      ? {}
      : {
          content: { align: 'start', ...(isRecord(ownProps.content) ? ownProps.content : {}) },
          ui: {
            ...(isRecord(ownProps.ui) ? ownProps.ui : {}),
            content: mergeFormUiClass(
              ITEM_MENU,
              isRecord(ownProps.ui) && isString(ownProps.ui.content)
                ? ownProps.ui.content
                : undefined,
            ),
          },
        }
  // SAFETY: an item field is a value field of the form; it only gains its key, its name (the tag
  // field's label, read by assistive technology since the item's field draws none), its size and
  // where its menu opens.
  return {
    ...record,
    key: `${props.field.key}__adding`,
    label: Object.getOwnPropertyDescriptor(props.field, 'label')?.value ?? t('form.fields.tag.add'),
    props: { size: row.value.item, ...ownProps, ...menu },
  } as unknown as FormField
})
const parentPath = computed(() => props.path.slice(0, -1))
const itemPath = computed(() => [...parentPath.value, itemField.value.key])
/** The class the menus of the item's field carry, so a press in one stays inside this field. */
const itemOwnerClass = computed(
  () => `nut-form-field-owner:${encodeURIComponent(itemPath.value.join('.'))}`,
)
const typed = computed<string>(() => {
  const value = form.getValue(itemPath.value)
  return isString(value) ? value : ''
})

/** The item field's validators, which every tag is checked against after the item's own rules. */
const itemValidators = computed<Readonly<Record<string, unknown>> | null>(() => {
  const own = props.field.item?.field
  const validators = own ? Object.getOwnPropertyDescriptor(own, 'validators')?.value : undefined
  if (isFunction(validators)) {
    const result: unknown = validators(form.getFieldCallbackParams(itemPath.value, itemField.value))
    return isRecord(result) ? result : null
  }
  return isRecord(validators) ? validators : null
})
function validateValue(value: string) {
  const own = rules.value.validate(value)
  if (own !== null || !itemValidators.value) return own
  return checkTagValidators(itemValidators.value, value, t('form.validation.tagRule'))
}

const invalidTags = computed(() => findInvalidTags(values.value, validateValue))
const invalidByIndex = computed(
  () => new Map(invalidTags.value.map((invalid) => [invalid.index, invalid.message])),
)
const inputError = computed<string | null>(() => {
  const [first] = invalidTags.value
  if (!first) return null
  const params = { count: invalidTags.value.length, message: first.message, value: first.value }
  return invalidTags.value.length > 1
    ? t('form.validation.tagInvalidMany', params)
    : t('form.validation.tagInvalid', params)
})

watch(
  [() => props.path, inputError],
  ([path, message], _previous, onCleanup) => {
    form.setInputError(path, message)
    onCleanup(() => form.setInputError(path, null))
  },
  { immediate: true },
)

watch(
  () => options.selectedItems.value,
  (selected) => rememberOptions(selected),
  { immediate: true },
)

// Text typed with a separator (a phone keyboard, an autofill, a dictation) adds a tag per part it
// closes; the part still being typed stays in the field.
watch(typed, (text) => {
  if (hasTagSeparator(text)) {
    const { complete, rest } = splitTypedTags(text)
    const { skipped } = addTexts(complete)
    setTyped(skipped.length && !allowCustom.value ? [...skipped, rest].join(', ') : rest)
  }
  void sizeItemField()
})

/** A suggestion picked in the item's field is a tag at once, and « + » comes back. */
provideFormTextPick((option) => {
  if (!isString(option.value)) return
  rememberOptions([option])
  const result = addTags(values.value, [option.value], {
    max: max.value,
    normalize: (text) => text,
  })
  if (result.added.length) form.setValue(props.path, result.values)
  void stopAdding({ commit: false, refocus: true })
})

/** Draws the item's field in place of « + » and focuses it. */
async function startAdding() {
  if (!canAdd.value) return
  itemWidth.value = ITEM_MIN_WIDTH
  adding.value = true
  await focusItemField()
}

/** Closes the item's field, adding its text when asked, and brings « + » back. */
async function stopAdding({ commit, refocus }: { commit: boolean; refocus: boolean }) {
  if (commit) commitTyped()
  // Refused text stays typed, in the field still open, so it can be corrected.
  if (commit && typed.value) return
  setTyped('')
  adding.value = false
  if (!refocus) return
  await nextTick()
  addButton.value?.$el.focus()
}

async function focusItemField() {
  await nextTick()
  // The item's field loads its control on first use: on a busy page that can take a while, so the
  // wait is timed, not counted in frames.
  const deadline = performance.now() + FOCUS_WAIT_MS
  while (performance.now() < deadline) {
    const input = itemInput()
    if (input) {
      input.focus()
      placeCaretAtEnd(input)
      void sizeItemField()
      return
    }
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
}

/**
 * Sizes the item's field to its text, from a hidden copy in the same font: never under a short
 * tag, never over the row.
 */
async function sizeItemField() {
  await nextTick()
  const input = itemInput()
  const copy = mirror.value
  if (!input || !copy) return
  const style = getComputedStyle(input)
  copy.style.font = style.font
  copy.style.letterSpacing = style.letterSpacing
  copy.textContent = input.value || typed.value
  const edges =
    parseFloat(style.paddingLeft) +
    parseFloat(style.paddingRight) +
    parseFloat(style.borderLeftWidth) +
    parseFloat(style.borderRightWidth)
  // A leading icon takes part of the padding: the empty field still leaves room to type.
  const empty = Math.max(ITEM_MIN_WIDTH, Math.ceil(edges + 24))
  itemWidth.value = Math.max(empty, Math.ceil(copy.getBoundingClientRect().width + edges + 2))
}

/** An e-mail input has no caret position to set: it keeps the browser's own. */
function placeCaretAtEnd(input: HTMLInputElement) {
  try {
    input.setSelectionRange(input.value.length, input.value.length)
  } catch {
    // The input type has no selection.
  }
}

/** The control of the item's field, where the next value is typed. */
function itemInput() {
  const element = itemWrap.value?.querySelector('input, textarea')
  return element instanceof HTMLInputElement ? element : null
}

function setTyped(text: string) {
  form.setValue(itemPath.value, text || null)
  // Text the browser filled in without an input event never reached the model, so clearing the
  // model changes nothing on screen: the input is cleared itself.
  const input = itemInput()
  if (!text && input?.value) input.value = ''
}

/** Whether an element belongs to the field: its row, or a menu of its item field. */
function isInsideField(target: EventTarget | null) {
  if (!(target instanceof Element)) return false
  return Boolean(
    root.value?.contains(target) || target.closest(`.${CSS.escape(itemOwnerClass.value)}`),
  )
}

/** The menu of the item's field is open, with an option highlighted that Enter would pick. */
function pickingSuggestion(input: HTMLInputElement) {
  if (input.getAttribute('aria-expanded') !== 'true') return false
  const listbox = document.getElementById(input.getAttribute('aria-controls') ?? '')
  return Boolean(listbox?.querySelector('[data-highlighted]'))
}

function menuOpen(input: HTMLInputElement) {
  return input.getAttribute('aria-expanded') === 'true'
}

/**
 * Runs before the item's field sees a key: Enter adds the typed text and brings « + » back, comma
 * and semicolon add it and keep the field open for the next, Escape closes the field, and
 * Backspace on an empty field removes the last tag.
 */
function handleKeydown(event: KeyboardEvent) {
  const input = event.target
  if (!(input instanceof HTMLInputElement) || event.isComposing) return
  const consume = () => {
    event.preventDefault()
    event.stopPropagation()
  }
  // The field's value is the text, unmasked; an autofill can fill the input without an input event.
  const text = typed.value || input.value
  switch (event.key) {
    case 'Enter': {
      if (pickingSuggestion(input)) return
      consume()
      commitTyped(text)
      // Refused text stays typed, in the field still open, so it can be corrected.
      if (!typed.value) void stopAdding({ commit: false, refocus: true })
      return
    }
    case ',':
    case ';': {
      consume()
      commitTyped(text)
      return
    }
    case 'Escape': {
      if (menuOpen(input)) return
      consume()
      void stopAdding({ commit: false, refocus: true })
      return
    }
    case 'Backspace': {
      if (text || !values.value.length) return
      consume()
      form.setValue(props.path, values.value.slice(0, -1))
    }
  }
}

/** A pasted list makes one tag per line, comma or semicolon; pasted text without one stays typed. */
function handlePaste(event: ClipboardEvent) {
  if (!(event.target instanceof HTMLInputElement)) return
  const text = event.clipboardData?.getData('text') ?? ''
  if (!hasTagSeparator(text)) return
  event.preventDefault()
  event.stopPropagation()
  commitTyped(`${typed.value || event.target.value}${text}`)
}

/** Leaving the field adds the typed text, as Enter would, and brings « + » back. */
function handleFocusOut(event: FocusEvent) {
  if (isInsideField(event.relatedTarget)) return
  // A press in the item's menu moves the focus nowhere for a moment: it stays when it comes back.
  requestAnimationFrame(() => {
    if (isInsideField(document.activeElement)) return
    if (adding.value) void stopAdding({ commit: allowCustom.value, refocus: false })
    handleBlur(event)
  })
}

/** The option a tag stands for, so the tag shows its label and visual; none for a typed value. */
function tagOption(value: string) {
  return knownOptions.value.get(formOptionKey(value))
}

/** The text of a tag: its option's label, or its value as the item's field shows it. */
function tagLabel(value: string) {
  const option = tagOption(value)
  if (option) return option.label
  const itemProps: unknown = Object.getOwnPropertyDescriptor(itemField.value, 'props')?.value
  const mask = isRecord(itemProps) ? itemProps.mask : undefined
  // SAFETY: a text field's `mask` prop is a FormTextMask: a pattern or Maska options.
  return isString(mask) || isRecord(mask) ? applyTextMask(value, mask as FormTextMask) : value
}

function rememberOptions(found: readonly ResolvedFormOption[]) {
  if (!found.length) return
  const next = new Map(knownOptions.value)
  for (const option of found) next.set(formOptionKey(option.value), option)
  knownOptions.value = next
}

/** The option this field lists for a text, so typed text that names an option uses its value. */
function optionForText(text: string) {
  const term = foldTagSearch(text)
  const value = rules.value.normalize(text)
  return options.items.value.find(
    (option) =>
      option.value === value ||
      foldTagSearch(option.label) === term ||
      foldTagSearch(String(option.value)) === term,
  )
}

/** Adds texts as tags. Texts that name an option add its value; refused texts stay typed. */
function addTexts(texts: readonly string[]) {
  const picked: ResolvedFormOption[] = []
  const resolved = texts.map((text) => {
    const option = hasOptions.value ? optionForText(text) : undefined
    if (option && isString(option.value)) {
      picked.push(option)
      return option.value
    }
    return text
  })
  const result = addTags(values.value, resolved, {
    accept: allowCustom.value
      ? undefined
      : (value) => picked.some((option) => option.value === value),
    max: max.value,
    normalize: (text) =>
      picked.some((option) => option.value === text) ? text : rules.value.normalize(text),
  })
  rememberOptions(picked)
  if (result.added.length) form.setValue(props.path, result.values)
  return result
}

/** Adds the typed text as tags, a list as one tag per part, and empties the item's field. */
function commitTyped(text = typed.value) {
  if (!text.trim()) {
    setTyped('')
    return
  }
  const { skipped } = addTexts(splitTagText(text))
  setTyped(skipped.length && !allowCustom.value ? skipped.join(', ') : '')
}

function removeTag(index: number) {
  form.setValue(
    props.path,
    values.value.filter((_value, position) => position !== index),
  )
}
</script>

<template>
  <FormFieldShell :field="field" :path="path">
    <!-- Naive UI's dynamic tags: one row that wraps, with no box of its own. The tags, then « + »,
         which turns into the item's field, as high as a tag and as wide as its text. -->
    <div
      ref="root"
      :class="
        mergeFormUiClass(
          'flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1',
          controlProps.ui?.root,
        )
      "
      data-form-tag-row
      @focusout="handleFocusOut"
    >
      <UBadge
        v-for="(value, index) in values"
        :key="`${index}:${value}`"
        :color="invalidByIndex.has(index) ? 'error' : 'neutral'"
        variant="soft"
        size="md"
        :class="mergeFormUiClass(mergeFormUiClass(TAG, row.height), controlProps.ui?.item)"
        :data-invalid="invalidByIndex.has(index) || undefined"
        data-form-tag
      >
        <UTooltip
          v-if="invalidByIndex.has(index)"
          :text="invalidByIndex.get(index)"
          :content="{ side: 'top' }"
        >
          <span
            :class="mergeFormUiClass('block min-w-0 truncate', controlProps.ui?.itemText)"
            :aria-label="`${tagLabel(value)}, ${invalidByIndex.get(index)}`"
            data-tag-invalid
          >
            {{ tagLabel(value) }}
          </span>
        </UTooltip>
        <span
          v-else-if="tagOption(value)"
          :class="mergeFormUiClass('block min-w-0', controlProps.ui?.itemText)"
          :title="value"
          data-form-tag-option
        >
          <FormOptionToken :option="tagOption(value)!" :render="renderValue" />
        </span>
        <span v-else :class="mergeFormUiClass('block min-w-0 truncate', controlProps.ui?.itemText)">
          {{ tagLabel(value) }}
        </span>
        <template v-if="!disabled" #trailing>
          <button
            type="button"
            tabindex="-1"
            :class="mergeFormUiClass(TAG_DELETE, controlProps.ui?.itemDelete)"
            :aria-label="t('form.fields.tag.remove', { label: tagLabel(value) })"
            data-form-tag-remove
            @mousedown.prevent
            @click.stop="removeTag(index)"
          >
            <UIcon name="i-lucide-x" class="size-3.5" />
          </button>
        </template>
      </UBadge>

      <span
        v-if="adding && canAdd"
        ref="itemWrap"
        :class="
          mergeFormUiClass(
            'relative max-w-full min-w-0 shrink-0 [&_[data-slot=root]]:w-full',
            row.field,
          )
        "
        :style="{ width: `${itemWidth}px` }"
        data-form-tag-item
        @keydown.capture="handleKeydown"
        @paste.capture="handlePaste"
        @input.capture="sizeItemField"
      >
        <TagItemScope>
          <FormFieldRenderer :field="itemField" :parent-path="parentPath" bare />
        </TagItemScope>
        <span
          ref="mirror"
          aria-hidden="true"
          class="pointer-events-none invisible absolute start-0 top-0 whitespace-pre"
        />
      </span>
      <UButton
        v-else-if="canAdd"
        ref="addButton"
        icon="i-lucide-plus"
        color="neutral"
        variant="ghost"
        size="sm"
        square
        :class="mergeFormUiClass(mergeFormUiClass(ADD, row.height), controlProps.ui?.add)"
        :aria-label="t('form.fields.tag.add')"
        data-form-tag-add
        @click="startAdding"
      />
      <span
        v-else-if="!values.length && placeholder"
        class="text-sm text-dimmed"
        data-form-tag-empty
      >
        {{ placeholder }}
      </span>
    </div>
  </FormFieldShell>
</template>
