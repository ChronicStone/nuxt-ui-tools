<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import UInputTags from '@nuxt/ui/components/InputTags.vue'
import UPopover from '@nuxt/ui/components/Popover.vue'
import UTooltip from '@nuxt/ui/components/Tooltip.vue'
import { createReusableTemplate, useResizeObserver } from '@vueuse/core'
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
  FormControlSize,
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
  splitTypedTags,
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
/**
 * The leading icon and trailing count sit on the first row of tags rather than centred on all of
 * them: their top padding is the control's own, per size.
 */
const FIRST_ROW_PADDING = {
  lg: 'pt-2',
  md: 'pt-1.5',
  sm: 'pt-1.5',
  xl: 'pt-2',
  xs: 'pt-1',
} as const
/** Room around the open list for the field's focus outline, which draws outside the control. */
const PANEL_OUTLINE = 3

/** The tags control, drawn once on the field's line and once in the open list of a collapsed field. */
const [DefineTags, ReuseTags] = createReusableTemplate<{ panel: boolean }>()

const { t } = useUiToolsLocale()
const {
  controlProps,
  controlSize,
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
/** The open list of a collapsed field, floating over the page with every tag. */
const panel = ref<HTMLElement | null>(null)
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
/** The field's message, repeated under the open list, which covers the one under the field. */
const fieldError = computed<string | undefined>(() => {
  const error = form.getFieldError(props.path)
  return isString(error) && error ? error : undefined
})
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
/** The menu hangs under the control being typed in: the open list of a collapsed field. */
function menuOpenIn(inPanel: boolean) {
  return menuOpen.value && (!collapse.value || (inPanel && expanded.value))
}
const activeRow = computed<TagMenuRow | undefined>(() =>
  menuOpen.value ? rows.value[highlighted.value] : undefined,
)

const collapse = computed<boolean>(() => fieldProps.value.overflow === 'collapse')
/** A collapsed field shows every tag in a list over the page while it is being edited. */
const expanded = ref<boolean>(false)
/** Escape gives the focus back to the field's line without opening the list again. */
let keepFolded = false
/** Tags shown on the collapsed line; the rest are counted by `+N`. */
const visibleCount = ref<number>(Number.POSITIVE_INFINITY)
/** Width a lone first tag is truncated to on the collapsed line. */
const firstMax = ref<number | null>(null)
/** Height of the collapsed line, which the open list covers exactly. */
const collapsedHeight = ref<number>(0)
const hiddenCount = computed<number>(() =>
  collapse.value ? Math.max(0, values.value.length - visibleCount.value) : 0,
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
 * The open list is the control as a `wrap` field draws it.
 */
function tagsClass(inPanel: boolean) {
  const own = inPanel ? 'shadow-lg' : collapse.value ? 'flex-nowrap overflow-hidden' : undefined
  return mergeFormUiClass(
    'w-full',
    own,
    isString(controlProps.value.class) ? controlProps.value.class : undefined,
  )
}
const tagsStyle = computed(() =>
  firstMax.value === null ? undefined : { '--nut-tag-first-max': `${firstMax.value}px` },
)

function tagsUi(inPanel: boolean) {
  const line = collapse.value && !inPanel
  const firstRow = FIRST_ROW_PADDING[controlSize.value]
  return {
    ...controlProps.value.ui,
    item: mergeFormUiClass(
      'max-w-full min-w-0 has-[[data-tag-invalid]]:bg-error/10 has-[[data-tag-invalid]]:text-error has-[[data-tag-invalid]]:ring-error/40',
      line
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
      line ? 'order-2 min-w-16' : 'min-w-[6ch]',
      controlProps.value.ui?.input,
    ),
    leading: mergeFormUiClass('items-start', firstRow, controlProps.value.ui?.leading),
    trailing: mergeFormUiClass('items-start', firstRow, controlProps.value.ui?.trailing),
  }
}

const loading = computed<boolean>(
  () => validationPending.value || (menuOpen.value && searching.value && rows.value.length > 0),
)

onMounted(() => {
  tagsRoot.value = lineInput()?.parentElement ?? null
  void measure()
})
useResizeObserver(tagsRoot, () => void measure())
watch([values, knownOptions, collapse, () => invalidTags.value.length], () => void measure(), {
  flush: 'post',
})

/** Fits the collapsed line: how many tags show before `+N`, from their measured widths. */
async function measure() {
  await nextTick()
  const element = tagsRoot.value
  if (!collapse.value || !element) {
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
}

/**
 * The open list takes the focus and the text typed on the line, and shows its last row, as soon as
 * its input exists: a floating layer can mount a few frames after it opens.
 */
watch(
  panel,
  (element) => {
    const input = panelInput()
    if (!element || !input || !expanded.value) return
    const line = lineInput()
    input.value = searchTerm.value
    if (line) line.value = ''
    if (!disabled.value) input.focus()
    input.setSelectionRange(input.value.length, input.value.length)
    // The list scrolls in its floating layer, so the input closing it stays in view.
    const layer = element.parentElement
    if (layer) layer.scrollTop = layer.scrollHeight
  },
  { flush: 'post' },
)

// Tags added in the open list push its input down: the list follows it, so typing stays in view.
watch(
  () => values.value.length,
  async (count, previous) => {
    if (!expanded.value || count <= previous) return
    await nextTick()
    const layer = panel.value?.parentElement
    if (layer) layer.scrollTop = layer.scrollHeight
  },
)

function collapseBack({ refocus = false }: { refocus?: boolean } = {}) {
  if (!expanded.value) return
  const keepFocus = refocus && panel.value?.contains(document.activeElement)
  expanded.value = false
  open.value = false
  if (keepFocus) {
    keepFolded = true
    lineInput()?.focus()
    keepFolded = false
  }
}

function openFromMore() {
  expand()
}

function isInsideField(target: EventTarget | null) {
  return (
    target instanceof Node &&
    Boolean(
      root.value?.contains(target) || panel.value?.contains(target) || menu.value?.contains(target),
    )
  )
}

function handleFocusIn() {
  if (!keepFolded) expand()
}

function handleFocusOut(event: FocusEvent) {
  if (!isInsideField(event.relatedTarget)) collapseBack()
}

/** A press on the open list or the collapsed line keeps the focus in the input being typed in. */
function keepInputFocus(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Element)) return
  if (target.closest('[data-slot="itemDelete"]')) {
    event.preventDefault()
    return
  }
  if (!collapse.value || target instanceof HTMLInputElement) return
  event.preventDefault()
  if (expanded.value) inputElement()?.focus()
  else expand()
}

/** The open list closes on a press outside the field, never on one in its own menu. */
function keepPanelOpen(event: Event) {
  if (isInsideField(event.target)) event.preventDefault()
}

function handlePanelOpenUpdate(next: boolean) {
  if (!next) collapseBack()
}

/**
 * Tab from the open list goes where it would from the field's line: the list floats at the end of
 * the page, so the next control is found from the line instead.
 */
function tabFromPanel(backward: boolean) {
  const line = lineInput()
  collapseBack()
  if (!line) return
  const scope = line.closest('[role="dialog"]') ?? document.body
  const tabbable = [
    ...scope.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ].filter(
    // The line's own input sits out of the tab order while the list is open; it is the start point.
    (element) => element === line || (element.tabIndex >= 0 && element.getClientRects().length > 0),
  )
  const index = tabbable.indexOf(line)
  const next = tabbable[index + (backward ? -1 : 1)]
  keepFolded = true
  ;(next ?? line).focus()
  keepFolded = false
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

/** The input on the field's line. */
function lineInput() {
  const element = root.value?.querySelector('input')
  return element instanceof HTMLInputElement ? element : null
}

/** The open list's input, while the list is open. */
function panelInput() {
  const element = expanded.value ? panel.value?.querySelector('input') : null
  return element instanceof HTMLInputElement ? element : null
}

/** The input being typed in: the open list's while it is open, the line's otherwise. */
function inputElement() {
  return panelInput() ?? lineInput()
}

/** One of the field's two inputs, so typing works in whichever one holds the focus. */
function ownInput(target: EventTarget | null) {
  return target instanceof HTMLInputElement && (target === lineInput() || target === panelInput())
    ? target
    : null
}

/** Puts the search text in the input holding the focus, and empties the other one. */
function setSearch(text: string) {
  searchTerm.value = text
  const active = ownInput(document.activeElement) ?? inputElement()
  for (const element of [lineInput(), panelInput()]) {
    const next = element === active ? text : ''
    if (element && element.value !== next) element.value = next
  }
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
  // Text that still holds separators (set without an input event) is a list, never one tag.
  const { skipped } = addTexts(splitTagText(text))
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
  return ownInput(event.target) !== null
}

/**
 * Runs before the tags input sees a key, so the field owns every way a tag is added: Enter, comma,
 * semicolon and Tab add the typed text, arrows move through the menu, Backspace on an empty input
 * removes the last tag at once.
 */
function handleKeydown(event: KeyboardEvent) {
  const input = ownInput(event.target)
  if (!input || event.isComposing) return
  // The input's own text wins: an autofill or a script can set it without an input event.
  if (input.value !== searchTerm.value) searchTerm.value = input.value
  const text = searchTerm.value
  const consume = () => {
    event.preventDefault()
    event.stopPropagation()
  }

  switch (event.key) {
    case 'Enter': {
      consume()
      const row = activeRow.value
      if (hasTagSeparator(text)) commitTyped()
      else if (row) pickRow(row)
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
      if (!text.trim()) {
        if (!expanded.value) return
        consume()
        tabFromPanel(event.shiftKey)
        return
      }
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
      collapseBack({ refocus: true })
      return
    }
    case 'Backspace': {
      if (text || !values.value.length) return
      consume()
      removeLast()
      return
    }
  }
}

/**
 * Typed text that holds a separator adds a tag per part it closes, also when no key event named
 * the separator (a phone keyboard, an autofill, a dictation).
 */
function handleInput(event: Event) {
  const input = ownInput(event.target)
  if (!input) return
  if (hasTagSeparator(input.value)) {
    const { complete, rest } = splitTypedTags(input.value)
    const { skipped } = addTexts(complete)
    setSearch(skipped.length && !allowCustom.value ? [...skipped, rest].join(', ') : rest)
  } else {
    searchTerm.value = input.value
  }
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
  if (isInsideField(event.relatedTarget)) return
  if (allowCustom.value) commitTyped()
  else setSearch('')
  open.value = false
  handleBlur(event)
}

function openMenu() {
  if (!hasOptions.value || disabled.value) return
  // A collapsed field lists its suggestions under the open list.
  expand()
  options.activate()
  open.value = true
}

function handleOpenUpdate(next: boolean) {
  if (!next) open.value = false
}

/** A click on the field itself is not outside the menu: the menu stays while the user edits. */
function keepOpenInside(event: Event) {
  const target = event.target
  if (target instanceof Node && (root.value?.contains(target) || panel.value?.contains(target))) {
    event.preventDefault()
  }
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
  <DefineTags v-slot="{ panel: inPanel }">
    <UPopover
      :open="menuOpenIn(inPanel)"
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
          :class="tagsClass(inPanel)"
          :style="inPanel ? undefined : tagsStyle"
          delimiter=""
          :placeholder="full || values.length ? undefined : placeholder"
          :disabled="disabled"
          :loading="loading"
          :ui="tagsUi(inPanel)"
          :role="hasOptions ? 'combobox' : undefined"
          :aria-expanded="hasOptions ? menuOpenIn(inPanel) : undefined"
          :aria-controls="hasOptions ? listboxId : undefined"
          :aria-autocomplete="hasOptions ? 'list' : undefined"
          :aria-activedescendant="menuOpenIn(inPanel) ? activeRow?.id : undefined"
          :readonly="full || undefined"
          :tabindex="inPanel || !expanded ? undefined : -1"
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
            <span v-if="!inPanel && hiddenCount && index >= visibleCount" hidden data-tag-hidden />
          </template>
          <template #default="{ ui }">
            <template v-if="collapse && !inPanel">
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
                :aria-expanded="expanded"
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
  </DefineTags>

  <FormFieldShell :field="field" :path="path">
    <div
      ref="root"
      class="w-full"
      :data-form-tag-overflow="collapse ? (expanded ? 'open' : 'collapsed') : undefined"
      @keydown.capture="handleKeydown"
      @paste.capture="handlePaste"
      @mousedown.capture="keepInputFocus"
      @input="handleInput"
      @focusin="handleFocusIn"
      @focusout="handleFocusOut"
    >
      <!-- Collapsed, the open list floats over the line in the page's top layer, so a modal or a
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
          content: mergeFormUiClass(
            'w-[calc(var(--reka-popper-anchor-width)+6px)] sm:w-[max(calc(var(--reka-popper-anchor-width)+6px),min(486px,var(--reka-popper-available-width)))] max-h-(--reka-popper-available-height) overflow-y-auto overscroll-contain bg-transparent p-[3px] shadow-none ring-0 data-[state=closed]:animate-none data-[state=open]:animate-none',
            interactionOwnerClass,
          ),
        }"
        @update:open="handlePanelOpenUpdate"
      >
        <template #anchor>
          <div class="w-full">
            <ReuseTags :panel="false" />
          </div>
        </template>
        <template #content>
          <div
            ref="panel"
            data-form-tag-panel
            @keydown.capture="handleKeydown"
            @paste.capture="handlePaste"
            @mousedown.capture="keepInputFocus"
            @input="handleInput"
            @focusout="handleFocusOut"
          >
            <ReuseTags :panel="true" />
            <p
              v-if="fieldError"
              class="bg-default pt-2 text-sm text-error"
              data-form-tag-panel-error
            >
              {{ fieldError }}
            </p>
          </div>
        </template>
      </UPopover>
      <ReuseTags v-else :panel="false" />
    </div>
  </FormFieldShell>
</template>
