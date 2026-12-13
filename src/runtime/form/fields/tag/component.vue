<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import UInputTags from '@nuxt/ui/components/InputTags.vue'
import UPopover from '@nuxt/ui/components/Popover.vue'
import UTooltip from '@nuxt/ui/components/Tooltip.vue'
import { useEventListener, useResizeObserver } from '@vueuse/core'
import { computed, nextTick, onMounted, ref, shallowRef, useId, watch } from 'vue'
import type { VNodeChild } from 'vue'

import { useUiToolsLocale } from '../../../i18n/use-locale'
import FormFieldShell from '../../components/renderer/form-field-shell.vue'
import FormOptionItemLabel from '../../components/utils/form-option-item-label.vue'
import FormOptionLeading from '../../components/utils/form-option-leading.vue'
import FormOptionMenuFooter from '../../components/utils/form-option-menu-footer.vue'
import FormOptionSuffix from '../../components/utils/form-option-suffix.vue'
import FormOptionToken from '../../components/utils/form-option-token.vue'
import { useFieldControl } from '../../composables/use-field-control'
import type {
  FormOptionRenderContext,
  FormOptionValueRenderContext,
  FormTagField,
  FormValue,
  ResolvedFormOption,
} from '../../types'
import { formOptionKey } from '../../utils/options'
import { isNumber, isString } from '../../utils/predicate'
import { mergeFormUiClass } from '../../utils/ui'
import {
  addTags,
  findInvalidTags,
  fitTagRow,
  foldTagSearch,
  hasTagSeparator,
  resolveTagItemRules,
  splitTagText,
} from './items'

const props = defineProps<{
  field: FormTagField
  path: readonly string[]
}>()

/** Suggestions listed at once; a remote search pages its own results. */
const LOCAL_SUGGESTION_LIMIT = 50
/** Width the input keeps on the line of a collapsed field, so it stays usable. */
const COLLAPSED_INPUT_WIDTH = 64
/** Narrowest a lone tag is truncated to on a collapsed line before `+N` takes its place. */
const COLLAPSED_MIN_TAG_WIDTH = 56
/** The `+N` tag and its width probe, on top of the tags' own look for the control size. */
const MORE_TAG = 'shrink-0 tabular-nums'

const { t } = useUiToolsLocale()
const {
  controlProps,
  disabled,
  fieldProps,
  form,
  handleBlur,
  interactionOwnerClass,
  options,
  placeholder,
  validationPending,
} = useFieldControl(
  () => props.field,
  () => props.path,
  { omit: ['allowCustom', 'max', 'overflow'] },
)

const listboxId = useId()
const root = ref<HTMLElement | null>(null)
/** The tags control itself, measured to fit a collapsed line. */
const tagsRoot = ref<HTMLElement | null>(null)
/** Invisible `+N` tag with the widest count, so the line keeps room for the real one. */
const moreProbe = ref<HTMLElement | null>(null)
const listbox = ref<HTMLElement | null>(null)
/** The menu: its options and its footer, which keep the input focused while clicked. */
const menu = ref<HTMLElement | null>(null)
const searchTerm = ref<string>('')
const open = ref<boolean>(false)
const highlighted = ref<number>(0)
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
/**
 * The field's render functions, typed for any option: the context they receive carries the option
 * as the schema or the source gave it, which is one of this field's string options.
 */
type OptionRender = (context: FormOptionRenderContext) => VNodeChild
type ValueRender = (context: FormOptionValueRenderContext) => VNodeChild
// SAFETY: the menu and the tags only hand these functions options resolved from this field's own source.
const renderOption = computed(() => props.field.renderOption as OptionRender | undefined)
// SAFETY: as above, a tag only renders an option this field resolved.
const renderValue = computed(() => props.field.renderValue as ValueRender | undefined)

const invalidTags = computed(() => findInvalidTags(values.value, rules.value.validate))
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

/** Options the menu lists for the typed text: never a value the field already holds. */
const suggestions = computed<readonly ResolvedFormOption[]>(() => {
  if (!hasOptions.value) return []
  const taken = new Set(values.value)
  const available = options.items.value.filter(
    (option) => isString(option.value) && !taken.has(option.value) && !option.disabled,
  )
  if (options.remote.value) return available
  const term = foldTagSearch(searchTerm.value)
  if (!term) return available.slice(0, LOCAL_SUGGESTION_LIMIT)
  return available
    .filter(
      (option) =>
        foldTagSearch(option.label).includes(term) ||
        foldTagSearch(String(option.value)).includes(term),
    )
    .slice(0, LOCAL_SUGGESTION_LIMIT)
})

/** The value the typed text would add, when the field accepts it as typed. */
const typedValue = computed<string | null>(() => {
  if (!allowCustom.value || !searchTerm.value.trim()) return null
  const value = rules.value.normalize(searchTerm.value)
  return value === null || values.value.includes(value) ? null : value
})
/** An option whose label or value is exactly the typed text: Enter picks it rather than the text. */
const exactSuggestion = computed<ResolvedFormOption | undefined>(() => {
  const term = foldTagSearch(searchTerm.value)
  const value = typedValue.value
  if (!term) return undefined
  return suggestions.value.find(
    (option) =>
      foldTagSearch(option.label) === term ||
      foldTagSearch(String(option.value)) === term ||
      option.value === value,
  )
})

interface TagMenuRow {
  id: string
  kind: 'add' | 'option'
  value: string
  option?: ResolvedFormOption
}

/**
 * The rows of the menu. Typed text that is already a valid value comes first, so Enter adds it;
 * otherwise the options come first, so Enter picks the best match.
 */
const rows = computed<readonly TagMenuRow[]>(() => {
  const optionRows = suggestions.value.map<TagMenuRow>((option, index) => ({
    id: `${listboxId}-option-${index}`,
    kind: 'option',
    option,
    value: String(option.value),
  }))
  const value = typedValue.value
  if (value === null || exactSuggestion.value) return optionRows
  const addRow: TagMenuRow = { id: `${listboxId}-add`, kind: 'add', value }
  if (rules.value.validate(value) === null) return [addRow, ...optionRows]
  // Text that is no valid value yet is most likely a search: it is offered last, once results are in.
  return searching.value ? optionRows : [...optionRows, addRow]
})

const searching = computed<boolean>(
  () =>
    options.pending.value ||
    options.fetching.value ||
    (options.remote.value && searchTerm.value.trim() !== options.search.value),
)
const menuOpen = computed<boolean>(
  () => hasOptions.value && open.value && !disabled.value && !full.value,
)
const activeRow = computed<TagMenuRow | undefined>(() =>
  menuOpen.value ? rows.value[highlighted.value] : undefined,
)

const collapse = computed<boolean>(() => fieldProps.value.overflow === 'collapse')
/** A collapsed field shows every tag over the content below while it is being edited. */
const expanded = ref<boolean>(false)
/** Tags shown on the collapsed line; the rest are counted by `+N`. */
const visibleCount = ref<number>(Number.POSITIVE_INFINITY)
/** Width a lone first tag is truncated to on the collapsed line. */
const firstMax = ref<number | null>(null)
/** Height of the collapsed control, kept by the field while the open panel floats over the page. */
const collapsedHeight = ref<number>(0)
const folded = computed<boolean>(() => collapse.value && !expanded.value)
const hiddenCount = computed<number>(() =>
  folded.value ? Math.max(0, values.value.length - visibleCount.value) : 0,
)
const hidesInvalid = computed<boolean>(
  () =>
    hiddenCount.value > 0 &&
    invalidTags.value.some((invalid) => invalid.index >= visibleCount.value),
)

// The highlight goes back to the best row when the search or its first result changes, not when a
// next page is appended, so scrolling through a long list keeps its place.
watch(
  () => [searchTerm.value, rows.value[0]?.id, exactSuggestion.value?.value] as const,
  () => {
    const exact = exactSuggestion.value
    const index = exact ? rows.value.findIndex((row) => row.option === exact) : 0
    highlighted.value = Math.max(0, index)
  },
)
watch(
  () => rows.value.length,
  (length) => {
    if (highlighted.value >= length) highlighted.value = Math.max(0, length - 1)
  },
)

watch(searchTerm, (term) => {
  if (options.remote.value) options.setSearch(term)
})

watch(activeRow, async (row) => {
  if (!row) return
  await nextTick()
  listbox.value?.querySelector(`#${CSS.escape(row.id)}`)?.scrollIntoView({ block: 'nearest' })
})

/**
 * A collapsed line keeps its tags on one row: each keeps its width, a lone first tag truncates,
 * and the tags counted by `+N` move after the input, invisible, where they are still measured.
 * Open, the control floats over the content below with every tag, scrolling past a few lines.
 */
const tagsClass = computed(() =>
  mergeFormUiClass(
    'w-full',
    collapse.value
      ? expanded.value
        ? 'absolute inset-x-0 top-0 z-30 max-h-72 overflow-y-auto shadow-lg'
        : 'flex-nowrap overflow-hidden'
      : undefined,
    isString(controlProps.value.class) ? controlProps.value.class : undefined,
  ),
)
const tagsStyle = computed(() =>
  firstMax.value === null ? undefined : { '--nut-tag-first-max': `${firstMax.value}px` },
)

const tagsUi = computed(() => ({
  ...controlProps.value.ui,
  item: mergeFormUiClass(
    'max-w-full min-w-0 has-[[data-tag-invalid]]:bg-error/10 has-[[data-tag-invalid]]:text-error has-[[data-tag-invalid]]:ring-error/40',
    folded.value
      ? 'max-w-48 shrink-0 first:max-w-(--nut-tag-first-max,12rem) has-[[data-tag-hidden]]:invisible has-[[data-tag-hidden]]:order-3'
      : undefined,
    controlProps.value.ui?.item,
  ),
  itemDelete: mergeFormUiClass(
    'group-has-[[data-tag-invalid]]:text-error/70',
    controlProps.value.ui?.itemDelete,
  ),
  itemText: mergeFormUiClass('min-w-0', controlProps.value.ui?.itemText),
  input: mergeFormUiClass(
    collapse.value ? 'order-2 min-w-16' : 'min-w-[6ch]',
    controlProps.value.ui?.input,
  ),
}))

const loading = computed<boolean>(
  () => validationPending.value || (menuOpen.value && searching.value && rows.value.length > 0),
)

onMounted(() => {
  tagsRoot.value = inputElement()?.parentElement ?? null
  void measure()
})
useResizeObserver(tagsRoot, () => void measure())
watch([values, knownOptions, folded, () => invalidTags.value.length], () => void measure(), {
  flush: 'post',
})

/** Fits the collapsed line: how many tags show before `+N`, from their measured widths. */
async function measure() {
  await nextTick()
  const element = tagsRoot.value
  if (!folded.value || !element) {
    return
  }
  const style = getComputedStyle(element)
  const available =
    element.clientWidth -
    (parseFloat(style.paddingLeft) || 0) -
    (parseFloat(style.paddingRight) || 0)
  if (available <= 0) return
  // The first tag is measured at its usual width, not at the width a previous fit truncated it to.
  element.style.setProperty('--nut-tag-first-max', '12rem')
  const tags = [...element.querySelectorAll(':scope > [data-slot="item"]')].map(
    (item) => item.getBoundingClientRect().width,
  )
  if (firstMax.value !== null) {
    element.style.setProperty('--nut-tag-first-max', `${firstMax.value}px`)
  }
  const fit = fitTagRow({
    available,
    gap: parseFloat(style.columnGap) || 0,
    input: COLLAPSED_INPUT_WIDTH,
    minTag: COLLAPSED_MIN_TAG_WIDTH,
    more: moreProbe.value?.getBoundingClientRect().width ?? 0,
    tags,
  })
  visibleCount.value = fit.count
  firstMax.value = fit.firstMax ?? null
  collapsedHeight.value = element.offsetHeight
}

/** Opens every tag; a disabled field opens only from `+N`, to read the tags it hides. */
function expand() {
  if (!collapse.value || expanded.value) return
  if (tagsRoot.value) collapsedHeight.value = tagsRoot.value.offsetHeight
  expanded.value = true
  void nextTick(() => {
    // The input closes the open list, so it stays in view however many tags it holds.
    const element = tagsRoot.value
    if (element) element.scrollTop = element.scrollHeight
  })
}

function collapseBack() {
  expanded.value = false
}

function openFromMore() {
  inputElement()?.focus()
  expand()
}

function isInsideField(target: EventTarget | null) {
  return (
    target instanceof Node && Boolean(root.value?.contains(target) || menu.value?.contains(target))
  )
}

function handleFocusIn() {
  expand()
}

function handleFocusOut(event: FocusEvent) {
  if (!isInsideField(event.relatedTarget)) collapseBack()
}

// A removed tag takes its focused cross with it, so leaving the open list is also a press outside.
useEventListener(
  () => (expanded.value ? document : null),
  'pointerdown',
  (event: PointerEvent) => {
    if (!isInsideField(event.target)) collapseBack()
  },
  { capture: true },
)

/** The cross of a tag keeps the focus in the input, so removing a tag never leaves the field. */
function keepInputFocus(event: MouseEvent) {
  const target = event.target
  if (target instanceof Element && target.closest('[data-slot="itemDelete"]')) {
    event.preventDefault()
  }
}

/** The option a tag stands for, so the tag shows its label and visual; none for a typed value. */
function tagOption(value: string) {
  return knownOptions.value.get(formOptionKey(value))
}

function rememberOptions(found: readonly ResolvedFormOption[]) {
  if (!found.length) return
  const next = new Map(knownOptions.value)
  for (const option of found) next.set(formOptionKey(option.value), option)
  knownOptions.value = next
}

/** Options the field lists for a value, so typed text that names an option uses its value. */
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

function inputElement() {
  const element = root.value?.querySelector('input')
  return element instanceof HTMLInputElement ? element : null
}

function setSearch(text: string) {
  searchTerm.value = text
  const element = inputElement()
  if (element && element.value !== text) element.value = text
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

function commitTyped() {
  const text = searchTerm.value
  if (!text.trim()) return true
  const { skipped } = addTexts([text])
  if (skipped.length && !allowCustom.value) return false
  setSearch('')
  return true
}

function pickRow(row: TagMenuRow) {
  if (row.option) rememberOptions([row.option])
  const result = addTags(values.value, [row.value], {
    max: max.value,
    normalize: (text) => (row.kind === 'option' ? text : rules.value.normalize(text)),
  })
  if (result.added.length) form.setValue(props.path, result.values)
  setSearch('')
  open.value = false
  inputElement()?.focus()
}

function removeLast() {
  if (!values.value.length) return
  form.setValue(props.path, values.value.slice(0, -1))
}

function moveHighlight(step: number) {
  if (!rows.value.length) return
  highlighted.value = (highlighted.value + step + rows.value.length) % rows.value.length
}

function isOwnInput(event: Event) {
  return event.target instanceof HTMLInputElement && event.target === inputElement()
}

/**
 * Runs before the tags input sees a key, so the field owns every way a tag is added: Enter, comma,
 * semicolon and Tab add the typed text, arrows move through the menu, Backspace on an empty input
 * removes the last tag at once.
 */
function handleKeydown(event: KeyboardEvent) {
  if (!isOwnInput(event) || event.isComposing) return
  const text = searchTerm.value
  const consume = () => {
    event.preventDefault()
    event.stopPropagation()
  }

  switch (event.key) {
    case 'Enter': {
      consume()
      const row = activeRow.value
      if (row) pickRow(row)
      else if (!awaitingSuggestions()) commitTyped()
      return
    }
    case ',':
    case ';': {
      consume()
      commitTyped()
      return
    }
    case 'Tab': {
      if (!text.trim()) return
      consume()
      const row = activeRow.value
      if (row && !allowCustom.value) pickRow(row)
      else commitTyped()
      return
    }
    case 'ArrowDown':
    case 'ArrowUp': {
      if (!hasOptions.value) return
      consume()
      if (!menuOpen.value) {
        openMenu()
        return
      }
      moveHighlight(event.key === 'ArrowDown' ? 1 : -1)
      return
    }
    case 'Escape': {
      if (menuOpen.value) {
        consume()
        open.value = false
        return
      }
      if (!expanded.value) return
      consume()
      collapseBack()
      return
    }
    case 'Backspace': {
      const element = inputElement()
      if (text || element?.value || !values.value.length) return
      consume()
      removeLast()
      return
    }
  }
}

function handleInput(event: Event) {
  if (!isOwnInput(event)) return
  const element = inputElement()
  searchTerm.value = element?.value ?? ''
  if (searchTerm.value) expand()
  if (searchTerm.value.trim()) openMenu()
  else open.value = false
}

/** A pasted list makes one tag per line, comma or semicolon; pasted text without one stays typed. */
function handlePaste(event: ClipboardEvent) {
  if (!isOwnInput(event)) return
  const text = event.clipboardData?.getData('text') ?? ''
  if (!hasTagSeparator(text)) return
  event.preventDefault()
  event.stopPropagation()
  addTexts(splitTagText(`${searchTerm.value}${text}`))
  setSearch('')
  open.value = false
}

/**
 * Suggestions are still loading for text that is not a valid value yet: Enter waits for them rather
 * than adding a name typed as a search as an invalid tag.
 */
function awaitingSuggestions() {
  if (!menuOpen.value || !searching.value) return false
  const value = typedValue.value
  return value === null || rules.value.validate(value) !== null
}

function handleInputBlur(event: FocusEvent) {
  const next = event.relatedTarget
  if (next instanceof Node && (menu.value?.contains(next) || tagsRoot.value?.contains(next))) return
  if (allowCustom.value) commitTyped()
  else setSearch('')
  open.value = false
  handleBlur(event)
}

function openMenu() {
  if (!hasOptions.value || disabled.value) return
  options.activate()
  open.value = true
}

function handleOpenUpdate(next: boolean) {
  if (!next) open.value = false
}

/** A click on the field itself is not outside the menu: the menu stays while the user edits. */
function keepOpenInside(event: Event) {
  const target = event.target
  if (target instanceof Node && root.value?.contains(target)) event.preventDefault()
}

function preventAutoFocus(event: Event) {
  event.preventDefault()
}

function updateTags(next: FormValue) {
  form.setValue(props.path, Array.isArray(next) ? next.filter(isString) : [])
}

function tagLabel(value: string) {
  return tagOption(value)?.label ?? value
}
</script>

<template>
  <FormFieldShell :field="field" :path="path">
    <div
      ref="root"
      class="relative w-full"
      :style="collapse && expanded ? { height: `${collapsedHeight}px` } : undefined"
      :data-form-tag-overflow="collapse ? (expanded ? 'open' : 'collapsed') : undefined"
      @keydown.capture="handleKeydown"
      @paste.capture="handlePaste"
      @mousedown.capture="keepInputFocus"
      @input="handleInput"
      @focusin="handleFocusIn"
      @focusout="handleFocusOut"
    >
      <UPopover
        :open="menuOpen"
        :content="{
          side: 'bottom',
          align: 'start',
          sideOffset: 4,
          collisionPadding: 12,
          onOpenAutoFocus: preventAutoFocus,
          onCloseAutoFocus: preventAutoFocus,
          onInteractOutside: keepOpenInside,
        }"
        :ui="{
          content: mergeFormUiClass(
            'w-(--reka-popper-anchor-width) min-w-56 overflow-hidden p-0',
            interactionOwnerClass,
          ),
        }"
        @update:open="handleOpenUpdate"
      >
        <template #anchor>
          <UInputTags
            :model-value="[...values]"
            v-bind="controlProps"
            :class="tagsClass"
            :style="tagsStyle"
            delimiter=""
            :placeholder="full || values.length ? undefined : placeholder"
            :disabled="disabled"
            :loading="loading"
            :ui="tagsUi"
            :role="hasOptions ? 'combobox' : undefined"
            :aria-expanded="hasOptions ? menuOpen : undefined"
            :aria-controls="hasOptions ? listboxId : undefined"
            :aria-autocomplete="hasOptions ? 'list' : undefined"
            :aria-activedescendant="activeRow?.id"
            :readonly="full || undefined"
            data-form-tag-input
            @update:model-value="updateTags"
            @blur="handleInputBlur"
          >
            <template #item-text="{ item, index }">
              <UTooltip
                v-if="invalidByIndex.has(index)"
                :text="invalidByIndex.get(index)"
                :content="{ side: 'top' }"
              >
                <span
                  class="block min-w-0 truncate"
                  data-tag-invalid
                  :aria-label="`${tagLabel(String(item))}, ${invalidByIndex.get(index)}`"
                >
                  {{ tagLabel(String(item)) }}
                </span>
              </UTooltip>
              <span
                v-else-if="tagOption(String(item))"
                class="block min-w-0"
                :title="String(item)"
                data-form-tag-option
              >
                <FormOptionToken :option="tagOption(String(item))!" :render="renderValue" />
              </span>
              <span v-else class="block min-w-0 truncate">{{ item }}</span>
              <span v-if="hiddenCount && index >= visibleCount" hidden data-tag-hidden />
            </template>
            <template #default="{ ui }">
              <template v-if="collapse && !expanded">
                <button
                  v-if="hiddenCount"
                  type="button"
                  tabindex="-1"
                  :class="
                    ui.item({
                      class: [
                        MORE_TAG,
                        'order-1 cursor-pointer',
                        hidesInvalid
                          ? 'bg-error/10 text-error ring-error/40'
                          : 'hover:bg-accented/50',
                      ],
                    })
                  "
                  :aria-label="t('form.fields.tag.more', { count: hiddenCount })"
                  :data-invalid="hidesInvalid || undefined"
                  data-form-tag-more
                  @mousedown.prevent
                  @click.stop="openFromMore"
                >
                  +{{ hiddenCount }}
                </button>
                <span
                  ref="moreProbe"
                  aria-hidden="true"
                  data-form-tag-more-probe
                  :class="ui.item({ class: [MORE_TAG, 'pointer-events-none invisible absolute'] })"
                >
                  +{{ values.length }}
                </span>
              </template>
            </template>
            <template v-if="max !== undefined" #trailing>
              <span
                class="text-xs text-muted tabular-nums"
                :class="full ? 'text-highlighted' : undefined"
                :aria-label="t('form.fields.tag.count', { count: values.length, max })"
                data-form-tag-count
              >
                {{ values.length }}/{{ max }}
              </span>
            </template>
          </UInputTags>
        </template>

        <template #content>
          <div ref="menu" @mousedown.prevent>
            <div
              :id="listboxId"
              ref="listbox"
              role="listbox"
              data-slot="viewport"
              class="max-h-60 scroll-py-1 overflow-y-auto p-1"
            >
              <div
                v-for="(row, index) in rows"
                :id="row.id"
                :key="row.id"
                role="option"
                :aria-selected="index === highlighted"
                :data-highlighted="index === highlighted ? '' : undefined"
                :data-form-tag-row="row.kind"
                class="group relative flex w-full cursor-pointer items-center gap-1.5 p-1.5 text-sm text-default outline-none select-none before:absolute before:inset-px before:z-[-1] before:rounded-md before:transition-colors data-highlighted:text-highlighted data-highlighted:before:bg-elevated/50"
                @mousemove="highlighted = index"
                @click="pickRow(row)"
              >
                <template v-if="row.kind === 'add'">
                  <UIcon name="i-lucide-plus" class="size-4 shrink-0 text-dimmed" />
                  <span class="min-w-0 flex-1 truncate">
                    {{ t('form.fields.tag.add', { label: row.value }) }}
                  </span>
                  <UIcon
                    v-if="rules.validate(row.value) !== null"
                    name="i-lucide-circle-alert"
                    class="size-4 shrink-0 text-error"
                  />
                </template>
                <template v-else-if="row.option">
                  <FormOptionLeading :option="renderOption ? undefined : row.option" />
                  <span class="flex min-w-0 flex-1 flex-col">
                    <span class="truncate">
                      <FormOptionItemLabel :option="row.option" :render="renderOption" />
                    </span>
                    <span
                      v-if="row.option.description && !renderOption"
                      class="truncate text-[12.5px] text-muted"
                    >
                      {{ row.option.description }}
                    </span>
                  </span>
                  <FormOptionSuffix v-if="!renderOption" :option="row.option" />
                </template>
              </div>

              <div
                v-if="!rows.length"
                class="flex items-center gap-2 p-1.5 text-sm text-muted"
                :data-form-tag-state="searching ? 'searching' : 'empty'"
              >
                <UIcon
                  v-if="searching"
                  name="i-lucide-loader-circle"
                  class="size-4 shrink-0 animate-spin"
                />
                {{ searching ? t('form.fields.tag.searching') : t('form.fields.tag.empty') }}
              </div>
            </div>
            <FormOptionMenuFooter :options="options" :disabled="disabled" />
          </div>
        </template>
      </UPopover>
    </div>
  </FormFieldShell>
</template>
