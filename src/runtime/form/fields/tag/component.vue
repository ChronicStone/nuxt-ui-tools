<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import UPopover from '@nuxt/ui/components/Popover.vue'
import UTooltip from '@nuxt/ui/components/Tooltip.vue'
import { createReusableTemplate, useResizeObserver } from '@vueuse/core'
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue'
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
import {
  addTags,
  checkTagValidators,
  findInvalidTags,
  fitTagRow,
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

/** Narrowest a lone tag is truncated to on a collapsed row before `+N` takes its place. */
const COLLAPSED_MIN_TAG_WIDTH = 56
/** Room around the open list for the focus ring of the field typed in, drawn outside it. */
const PANEL_OUTLINE = 3
const FOCUS_WAIT_MS = 2000
/** The item's field is one tag high: its control size for each size of the form's controls. */
const ITEM_FIELD_SIZE: Record<FormControlSize, FormControlSize> = {
  lg: 'sm',
  md: 'xs',
  sm: 'xs',
  xl: 'md',
  xs: 'xs',
}
const TAG =
  'inline-flex h-6 max-w-full min-w-0 shrink-0 items-center gap-0.5 rounded-md bg-elevated ps-2 pe-0.5 text-xs text-default ring ring-inset ring-accented data-invalid:bg-error/10 data-invalid:text-error data-invalid:ring-error/40'
const TAG_DELETE =
  'inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-dimmed outline-none hover:bg-accented/60 hover:text-default focus-visible:ring-2 focus-visible:ring-primary group-data-invalid:text-error/70 group-data-invalid:hover:text-error'
const MORE =
  'inline-flex h-6 shrink-0 cursor-pointer items-center rounded-md bg-elevated px-2 text-xs font-medium text-toned tabular-nums ring ring-inset ring-accented hover:bg-accented/50 data-invalid:bg-error/10 data-invalid:text-error data-invalid:ring-error/40'
const ADD =
  'h-6 shrink-0 gap-1 rounded-md border border-dashed border-accented px-2 text-xs font-medium text-muted hover:border-transparent hover:bg-accented/50 hover:text-default'

/** The row of tags, drawn once on the field and once in the open list of a collapsed field. */
const [DefineRow, ReuseRow] = createReusableTemplate<{ panel: boolean }>()

const { t } = useUiToolsLocale()
const { controlProps, controlSize, disabled, fieldProps, form, handleBlur, options, placeholder } =
  useFieldControl(
    () => props.field,
    () => props.path,
    { omit: ['allowCustom', 'max', 'overflow'] },
  )

/** The field and its open list, with every tag. */
const root = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
/** The row of tags on the field itself, measured to fit a collapsed field. */
const row = ref<HTMLElement | null>(null)
/** Invisible `+N` tag with the widest count, so the row keeps room for the real one. */
const moreProbe = ref<HTMLElement | null>(null)
/** The « Add » button on the field's row, measured as the room a collapsed row keeps at its end. */
const addButton = ref<{ $el: HTMLElement } | null>(null)
/** The item's field is open after the tags, for the next value. */
const adding = ref<boolean>(false)
/** Counts picks, so the item's field draws afresh after each one. */
const itemRun = ref<number>(0)
/** Options picked or seen for the values the field holds, so a tag keeps its label. */
const knownOptions = shallowRef<ReadonlyMap<string, ResolvedFormOption>>(new Map())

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
 * The field the next value is typed in: the item's own, or a text field with this field's
 * placeholder, options and dependencies. It holds its text next to this field's value, out of
 * the output.
 */
const itemField = computed<FormField>(() => {
  const own = props.field.item?.field
  const base: FormValue = own ?? {
    dependencies: Object.getOwnPropertyDescriptor(props.field, 'dependencies')?.value,
    options: Object.getOwnPropertyDescriptor(props.field, 'options')?.value,
    placeholder: Object.getOwnPropertyDescriptor(props.field, 'placeholder')?.value,
    props: {
      icon: fieldProps.value.icon,
      inputType: props.field.item?.format === 'email' ? 'email' : 'text',
    },
    renderOption: props.field.renderOption,
    type: 'text',
  }
  const record = isRecord(base) ? base : {}
  const ownProps = isRecord(record.props) ? record.props : {}
  // SAFETY: an item field is a value field of the form; it only gains its key, its name (the tag
  // field's label, read by assistive technology since the item's field draws none) and its size.
  return {
    ...record,
    key: `${props.field.key}__adding`,
    label: Object.getOwnPropertyDescriptor(props.field, 'label')?.value ?? t('form.fields.tag.add'),
    props: { size: ITEM_FIELD_SIZE[controlSize.value], ...ownProps },
  } as FormField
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
/** The field's message, repeated under the open list, which covers the one under the field. */
const fieldError = computed<string | undefined>(() => {
  const error = form.getFieldError(props.path)
  return isString(error) && error ? error : undefined
})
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
  if (!hasTagSeparator(text)) return
  const { complete, rest } = splitTypedTags(text)
  const { skipped } = addTexts(complete)
  setTyped(skipped.length && !allowCustom.value ? [...skipped, rest].join(', ') : rest)
})

/** A suggestion picked in the item's field is a tag at once, and the field opens for the next. */
provideFormTextPick((option) => {
  if (!isString(option.value)) return
  rememberOptions([option])
  const result = addTags(values.value, [option.value], {
    max: max.value,
    normalize: (text) => text,
  })
  if (result.added.length) form.setValue(props.path, result.values)
  setTyped('')
  // A fresh field for the next value: the menu keeps no trace of the pick in its search text.
  itemRun.value += 1
  void focusItemField()
})

const collapse = computed<boolean>(() => fieldProps.value.overflow === 'collapse')
/** A collapsed field shows every tag in a list over the page while a value is being added. */
const expanded = ref<boolean>(false)
/** Tags shown on the collapsed row; the rest are counted by `+N`. */
const visibleCount = ref<number>(Number.POSITIVE_INFINITY)
/** Width a lone first tag is truncated to on the collapsed row. */
const firstMax = ref<number | null>(null)
/** Height of the collapsed row, which the open list covers exactly. */
const collapsedHeight = ref<number>(0)
const hiddenCount = computed<number>(() =>
  collapse.value ? Math.max(0, values.value.length - visibleCount.value) : 0,
)
const hidesInvalid = computed<boolean>(
  () =>
    hiddenCount.value > 0 &&
    invalidTags.value.some((invalid) => invalid.index >= visibleCount.value),
)
const rowStyle = computed(() =>
  firstMax.value === null ? undefined : { '--nut-tag-first-max': `${firstMax.value}px` },
)

/** The item's field shows on the field's row, or in the open list of a collapsed field. */
function showsItemField(inPanel: boolean) {
  return adding.value && canAdd.value && (collapse.value ? inPanel : true)
}

onMounted(() => void measure())
useResizeObserver(row, () => void measure())
watch(
  [values, knownOptions, collapse, canAdd, () => invalidTags.value.length],
  () => void measure(),
  { flush: 'post' },
)

/** Fits the collapsed row: how many tags show before `+N`, from their measured widths. */
async function measure() {
  await nextTick()
  const element = row.value
  if (!collapse.value || !element) return
  const available = element.clientWidth
  if (available <= 0) return
  // The first tag is measured at its usual width, not at the width a previous fit truncated it to.
  element.style.setProperty('--nut-tag-first-max', '12rem')
  const tags = [...element.querySelectorAll(':scope > [data-form-tag]')].map(
    (tag) => tag.getBoundingClientRect().width,
  )
  if (firstMax.value !== null) {
    element.style.setProperty('--nut-tag-first-max', `${firstMax.value}px`)
  }
  const fit = fitTagRow({
    available,
    gap: parseFloat(getComputedStyle(element).columnGap) || 0,
    input: addButton.value?.$el.getBoundingClientRect().width ?? 0,
    minTag: COLLAPSED_MIN_TAG_WIDTH,
    more: moreProbe.value?.getBoundingClientRect().width ?? 0,
    tags,
  })
  visibleCount.value = fit.count
  firstMax.value = fit.firstMax ?? null
  collapsedHeight.value = element.offsetHeight
}

/** Opens the item's field after the tags: in the open list of a collapsed field. */
async function startAdding() {
  if (collapse.value && !expanded.value) {
    if (row.value) collapsedHeight.value = row.value.offsetHeight
    expanded.value = true
  }
  if (!canAdd.value) return
  adding.value = true
  await focusItemField()
}

/** Closes the item's field, adding its text when asked, and gives the focus back to « Add ». */
async function stopAdding({ commit, refocus }: { commit: boolean; refocus: boolean }) {
  if (commit) commitTyped()
  else setTyped('')
  const wasExpanded = expanded.value
  adding.value = false
  expanded.value = false
  if (!refocus) return
  await nextTick()
  if (wasExpanded || collapse.value) addButton.value?.$el.focus()
  else (root.value?.querySelector<HTMLElement>('[data-form-tag-add]') ?? null)?.focus()
}

async function focusItemField() {
  await nextTick()
  // A floating list mounts a few frames after it opens, and the item's field loads its control on
  // first use: on a busy page both can take a while, so the wait is timed, not counted in frames.
  const deadline = performance.now() + FOCUS_WAIT_MS
  while (performance.now() < deadline) {
    const input = itemInput()
    if (input) {
      input.focus()
      placeCaretAtEnd(input)
      scrollPanelEnd()
      return
    }
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
}

/** An e-mail input has no caret position to set: it keeps the browser's own. */
function placeCaretAtEnd(input: HTMLInputElement) {
  try {
    input.setSelectionRange(input.value.length, input.value.length)
  } catch {
    // The input type has no selection.
  }
}

function scrollPanelEnd() {
  const layer = panel.value?.parentElement
  if (layer) layer.scrollTop = layer.scrollHeight
}

// Tags added in the open list push the item's field down: the list follows it.
watch(
  () => values.value.length,
  async (count, previous) => {
    if (!expanded.value || count <= previous) return
    await nextTick()
    scrollPanelEnd()
  },
)

/** The control of the item's field, where the next value is typed. */
function itemInput() {
  const scope = collapse.value ? panel.value : root.value
  const element = scope?.querySelector('[data-form-tag-item] input, [data-form-tag-item] textarea')
  return element instanceof HTMLInputElement ? element : null
}

function setTyped(text: string) {
  form.setValue(itemPath.value, text || null)
  // Text the browser filled in without an input event never reached the model, so clearing the
  // model changes nothing on screen: the input is cleared itself.
  const input = itemInput()
  if (!text && input?.value) input.value = ''
}

/** Whether an element belongs to the field: its row, its open list, or a menu of its item field. */
function isInsideField(target: EventTarget | null) {
  if (!(target instanceof Element)) return false
  return Boolean(
    root.value?.contains(target) ||
    panel.value?.contains(target) ||
    target.closest(`.${CSS.escape(itemOwnerClass.value)}`),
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
 * Runs before the item's field sees a key: Enter, comma and semicolon add the typed text, Escape
 * closes the field, and Backspace on an empty field removes the last tag.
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
      return
    }
    case 'Tab': {
      if (!expanded.value) return
      consume()
      tabFromPanel(event.shiftKey)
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

/** Leaving the field adds the typed text, as Enter would, and closes the item's field. */
function handleFocusOut(event: FocusEvent) {
  if (isInsideField(event.relatedTarget)) return
  // A press in the item's menu moves the focus nowhere for a moment: it stays when it comes back.
  requestAnimationFrame(() => {
    if (isInsideField(document.activeElement)) return
    if (adding.value || expanded.value) {
      void stopAdding({ commit: allowCustom.value, refocus: false })
    }
    handleBlur(event)
  })
}

/** The open list closes on a press outside the field, never on one in its own menus. */
function keepPanelOpen(event: Event) {
  if (isInsideField(event.target)) event.preventDefault()
}

function handlePanelOpenUpdate(next: boolean) {
  if (!next) void stopAdding({ commit: allowCustom.value, refocus: false })
}

/**
 * Tab from the open list goes where it would from the field's row: the list floats at the end of
 * the page, so the next control is found from the row's « Add » button instead.
 */
function tabFromPanel(backward: boolean) {
  commitTyped()
  adding.value = false
  expanded.value = false
  const start = addButton.value?.$el
  if (!start) return
  const scope = start.closest('[role="dialog"]') ?? document.body
  const tabbable = [
    ...scope.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ].filter(
    (element) =>
      element === start || (element.tabIndex >= 0 && element.getClientRects().length > 0),
  )
  const next = tabbable[tabbable.indexOf(start) + (backward ? -1 : 1)]
  void nextTick(() => (next ?? start).focus())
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

function preventAutoFocus(event: Event) {
  event.preventDefault()
}
</script>

<template>
  <DefineRow v-slot="{ panel: inPanel }">
    <div
      :ref="inPanel ? undefined : (element) => (row = element as HTMLElement | null)"
      class="flex min-h-6 min-w-0 items-center gap-1.5"
      :class="collapse && !inPanel ? 'flex-nowrap overflow-hidden' : 'flex-wrap'"
      :style="inPanel ? undefined : rowStyle"
      data-form-tag-row
    >
      <span
        v-for="(value, index) in values"
        :key="`${index}:${value}`"
        :class="
          mergeFormUiClass(
            mergeFormUiClass(
              TAG,
              'group',
              collapse && !inPanel
                ? 'max-w-48 first:max-w-(--nut-tag-first-max,12rem)' +
                    (hiddenCount && index >= visibleCount ? ' invisible order-3' : '')
                : undefined,
            ),
            controlProps.ui?.item,
          )
        "
        :data-invalid="invalidByIndex.has(index) || undefined"
        :data-hidden="(collapse && !inPanel && hiddenCount && index >= visibleCount) || undefined"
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
        <button
          v-if="!disabled"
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
      </span>

      <template v-if="collapse && !inPanel">
        <button
          v-if="hiddenCount"
          type="button"
          tabindex="-1"
          :class="mergeFormUiClass(MORE, 'order-1')"
          :aria-label="t('form.fields.tag.more', { count: hiddenCount })"
          :aria-expanded="expanded"
          :data-invalid="hidesInvalid || undefined"
          data-form-tag-more
          @mousedown.prevent
          @click.stop="startAdding"
        >
          +{{ hiddenCount }}
        </button>
        <span
          ref="moreProbe"
          aria-hidden="true"
          :class="mergeFormUiClass(MORE, 'pointer-events-none invisible absolute')"
          data-form-tag-more-probe
        >
          +{{ values.length }}
        </span>
      </template>

      <span
        v-if="showsItemField(inPanel)"
        class="w-full min-w-0 shrink-0 sm:w-64"
        data-form-tag-item
        @keydown.capture="handleKeydown"
        @paste.capture="handlePaste"
      >
        <FormFieldRenderer :key="itemRun" :field="itemField" :parent-path="parentPath" bare />
      </span>
      <UButton
        v-else-if="canAdd && !(inPanel && adding)"
        :ref="
          inPanel
            ? undefined
            : (component) => (addButton = component as { $el: HTMLElement } | null)
        "
        icon="i-lucide-plus"
        color="neutral"
        variant="ghost"
        size="xs"
        :label="t('form.fields.tag.add')"
        :class="
          mergeFormUiClass(
            mergeFormUiClass(ADD, collapse && !inPanel ? 'order-2' : undefined),
            controlProps.ui?.add,
          )
        "
        :tabindex="!inPanel && expanded ? -1 : undefined"
        :aria-expanded="collapse ? expanded : undefined"
        data-form-tag-add
        @click="startAdding"
      />

      <span
        v-if="max !== undefined"
        class="ms-auto shrink-0 text-xs text-muted tabular-nums"
        :class="[
          full ? 'text-highlighted' : undefined,
          collapse && !inPanel ? 'order-4' : undefined,
        ]"
        :aria-label="t('form.fields.tag.count', { count: values.length, max })"
        data-form-tag-count
      >
        {{ values.length }}/{{ max }}
      </span>
      <span
        v-if="!values.length && !canAdd && placeholder"
        class="text-sm text-dimmed"
        data-form-tag-empty
      >
        {{ placeholder }}
      </span>
    </div>
  </DefineRow>

  <FormFieldShell :field="field" :path="path">
    <div
      ref="root"
      class="w-full min-w-0"
      :data-form-tag-overflow="collapse ? (expanded ? 'open' : 'collapsed') : undefined"
      @focusout="handleFocusOut"
    >
      <!-- Collapsed, the open list floats over the row in the page's top layer, so a modal or a
           scrolling container never clips it and the page never moves. On a wider screen it is at
           least 480px wide, so a narrow field still lists two or three tags per row. -->
      <UPopover
        v-if="collapse"
        :open="expanded"
        :content="{
          side: 'bottom',
          align: 'start',
          sideOffset: -(collapsedHeight + PANEL_OUTLINE),
          alignOffset: -PANEL_OUTLINE,
          collisionPadding: 8,
          onOpenAutoFocus: preventAutoFocus,
          onCloseAutoFocus: preventAutoFocus,
          onInteractOutside: keepPanelOpen,
        }"
        :ui="{
          content:
            'w-[calc(var(--reka-popper-anchor-width)+6px)] sm:w-[max(calc(var(--reka-popper-anchor-width)+6px),min(486px,var(--reka-popper-available-width)))] max-h-(--reka-popper-available-height) overflow-y-auto overscroll-contain bg-default p-[3px] shadow-lg ring ring-default rounded-md data-[state=closed]:animate-none data-[state=open]:animate-none',
        }"
        @update:open="handlePanelOpenUpdate"
      >
        <template #anchor>
          <div class="w-full min-w-0">
            <ReuseRow :panel="false" />
          </div>
        </template>
        <template #content>
          <div ref="panel" data-form-tag-panel @focusout="handleFocusOut">
            <ReuseRow :panel="true" />
            <p v-if="fieldError" class="pt-2 text-sm text-error" data-form-tag-panel-error>
              {{ fieldError }}
            </p>
          </div>
        </template>
      </UPopover>
      <ReuseRow v-else :panel="false" />
    </div>
  </FormFieldShell>
</template>
