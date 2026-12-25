<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UInputMenu from '@nuxt/ui/components/InputMenu.vue'
import { createReusableTemplate, useResizeObserver } from '@vueuse/core'
import { vMaska } from 'maska/vue'
import { computed, ref, watch } from 'vue'
import type { Directive, VNodeChild } from 'vue'

import { useUiToolsLocale } from '../../../i18n/use-locale'
import FormFieldShell from '../../components/renderer/form-field-shell.vue'
import FormOptionItemLabel from '../../components/utils/form-option-item-label.vue'
import FormOptionLeading from '../../components/utils/form-option-leading.vue'
import FormOptionMenuFooter from '../../components/utils/form-option-menu-footer.vue'
import FormOptionSuffix from '../../components/utils/form-option-suffix.vue'
import { useFieldControl } from '../../composables/use-field-control'
import type {
  FormOptionRenderContext,
  FormTextField,
  FormValue,
  ResolvedFormOption,
} from '../../types'
import { applyTextMask, maskDirectiveOptions, stripTextMask } from '../../utils/mask'
import { isString } from '../../utils/predicate'
import { resolveFormText } from '../../utils/text'
import { mergeFormUiClass } from '../../utils/ui'
import { useFormTextPick } from './pick'

const props = defineProps<{
  field: FormTextField
  path: readonly string[]
  bare?: boolean
}>()

/** The control, drawn alone when bare and inside the field's shell otherwise. */
const [DefineControl, ReuseControl] = createReusableTemplate()

const { t } = useUiToolsLocale()
const {
  fieldProps,
  form,
  controlProps,
  disabled,
  handleBlur,
  interactionOwnerClass,
  options,
  placeholder,
  validationPending,
} = useFieldControl(
  () => props.field,
  () => props.path,
  { omit: ['inputType', 'prefix', 'suffix', 'mono', 'clearable', 'mask', 'maskOutput'] },
)
const onPick = useFormTextPick()
type OptionRender = (context: FormOptionRenderContext) => VNodeChild
// SAFETY: the menu only hands this function options resolved from this field's own string source.
const renderOption = computed(() => props.field.renderOption as OptionRender | undefined)
const model = computed<string | undefined>({
  get: () => displayValue(form.getValue(props.path)),
  set: (value) => form.setValue(props.path, normalize(value)),
})
const maskOptions = computed(() => maskDirectiveOptions(fieldProps.value.mask))
// A field whose mask is removed keeps its Maska instance, so it is reset to pass input through.
const vOptionalMaska: Directive<HTMLElement, ReturnType<typeof maskDirectiveOptions>> = (
  element,
  binding,
  vnode,
  previousVnode,
) => {
  if (typeof vMaska !== 'function') {
    return
  }
  if (binding.value !== undefined) {
    vMaska(element, binding, vnode, previousVnode)
  } else if (binding.oldValue !== undefined) {
    vMaska(
      element,
      {
        dir: {},
        instance: binding.instance,
        modifiers: {},
        oldValue: binding.oldValue,
        value: { mask: null },
      },
      vnode,
      previousVnode,
    )
  }
}
const prefix = computed(() => resolveFormText(fieldProps.value.prefix))
const suffix = computed(() => resolveFormText(fieldProps.value.suffix))
const showClear = computed(
  () => fieldProps.value.clearable === true && !disabled.value && Boolean(model.value),
)
const hasLeading = computed(() => Boolean(prefix.value) || Boolean(fieldProps.value.icon))
const hasTrailing = computed(
  () => Boolean(suffix.value) || Boolean(fieldProps.value.trailingIcon) || showClear.value,
)

/** Suggestions while typing: the field declares `options`. */
const suggests = computed<boolean>(
  () => Object.getOwnPropertyDescriptor(props.field, 'options')?.value !== undefined,
)
const menuOpen = ref<boolean>(false)
/** The options the menu lists. Each one fills the field in when picked. */
const menuItems = computed(() =>
  options.items.value.map((option) => ({
    ...option,
    onSelect: () => pick(option),
  })),
)
const menuUi = computed(() => ({
  ...affixUi.value,
  content: mergeFormUiClass(controlProps.value.ui?.content, interactionOwnerClass.value),
  itemDescription: mergeFormUiClass(
    renderOption.value ? 'hidden' : 'text-[12.5px]',
    controlProps.value.ui?.itemDescription,
  ),
}))
const menuLoading = computed<boolean>(
  () => validationPending.value || options.loading.value || options.fetching.value,
)

watch(
  () => model.value ?? '',
  (term) => {
    if (suggests.value && options.remote.value) {
      options.setSearch(term)
    }
  },
)

function handleMenuOpen(next: boolean) {
  menuOpen.value = next
  if (next) {
    options.activate()
  }
}

/** A pick handed to a parent: the menu's own write of the picked value right after is dropped. */
let handedPick: string | null = null

function pick(option: ResolvedFormOption) {
  if (!isString(option.value)) {
    return
  }
  if (!onPick) {
    model.value = option.value
    return
  }
  handedPick = option.value
  onPick(option)
}

function updateFromMenu(value: unknown) {
  const text = isString(value) ? value : undefined
  if (handedPick !== null && text === handedPick) {
    handedPick = null
    return
  }
  handedPick = null
  model.value = text
}

// The input pads one icon's width at each end, but a text prefix or suffix (`https://`, a site
// address, a unit) is wider and would sit over the value. The padding follows the measured width
// of the slot, estimated from the text's length until it is laid out.
const AFFIX_GAP_PX = 6
const leadingSlot = ref<HTMLElement | null>(null)
const trailingSlot = ref<HTMLElement | null>(null)
const leadingWidth = ref<number | null>(null)
const trailingWidth = ref<number | null>(null)

function slotOf(element: HTMLElement | null) {
  return element?.closest<HTMLElement>('[data-slot="leading"], [data-slot="trailing"]') ?? null
}

useResizeObserver(
  () => slotOf(leadingSlot.value),
  ([entry]) => {
    leadingWidth.value = entry ? (entry.target as HTMLElement).offsetWidth : null
  },
)
useResizeObserver(
  () => slotOf(trailingSlot.value),
  ([entry]) => {
    trailingWidth.value = entry ? (entry.target as HTMLElement).offsetWidth : null
  },
)

function affixInset(measured: number | null, text: string | undefined) {
  return measured
    ? `${measured + AFFIX_GAP_PX}px`
    : `${Math.max(2.25, (text?.length ?? 0) * 0.55 + 1.5)}rem`
}

// A long affix gives up its start, never the value: each one takes at most half the input, and
// the prefix is cut from the left so its end (`…/boutique/`) stays next to the value.
const affixUi = computed(() => ({
  ...controlProps.value.ui,
  leading: mergeFormUiClass(controlProps.value.ui?.leading, prefix.value ? 'max-w-1/2' : undefined),
  trailing: mergeFormUiClass(
    controlProps.value.ui?.trailing,
    suffix.value ? 'max-w-1/2' : undefined,
  ),
  base: mergeFormUiClass(
    controlProps.value.ui?.base,
    mergeFormUiClass(
      prefix.value ? 'ps-(--nut-form-prefix-width)' : undefined,
      suffix.value ? 'pe-(--nut-form-suffix-width)' : undefined,
    ),
  ),
}))
const affixStyle = computed(() => ({
  ...(prefix.value
    ? { '--nut-form-prefix-width': affixInset(leadingWidth.value, prefix.value) }
    : {}),
  ...(suffix.value
    ? { '--nut-form-suffix-width': affixInset(trailingWidth.value, suffix.value) }
    : {}),
}))
const controlClass = computed(() =>
  mergeFormUiClass(
    mergeFormUiClass('w-full', fieldProps.value.mono ? 'font-mono tabular-nums' : undefined),
    controlProps.value.class,
  ),
)

function displayValue(value: FormValue) {
  if (!isString(value)) {
    return
  }
  return fieldProps.value.mask ? applyTextMask(value, fieldProps.value.mask) : value
}

function normalize(value: string | undefined) {
  if (value === undefined || value === '') {
    return null
  }
  if (!fieldProps.value.mask) {
    return value
  }
  const masked = applyTextMask(value, fieldProps.value.mask)
  return fieldProps.value.maskOutput === 'raw'
    ? stripTextMask(masked, fieldProps.value.mask)
    : masked
}

function clear() {
  form.setValue(props.path, null)
}
</script>

<template>
  <DefineControl>
    <UInputMenu
      v-if="suggests"
      v-optional-maska="maskOptions"
      v-bind="controlProps"
      :model-value="model ?? ''"
      mode="autocomplete"
      value-key="value"
      label-key="label"
      :items="menuItems"
      :ui="menuUi"
      :style="affixStyle"
      :class="controlClass"
      :type="fieldProps.inputType ?? 'text'"
      :placeholder="placeholder"
      :disabled="disabled"
      :maxlength="fieldProps.maxlength"
      :icon="fieldProps.icon"
      :trailing-icon="fieldProps.trailingIcon ?? false"
      :loading="menuLoading"
      :ignore-filter="options.remote.value"
      :reset-search-term-on-blur="false"
      open-on-focus
      open-on-click
      data-form-text-suggest=""
      @update:model-value="updateFromMenu"
      @update:open="handleMenuOpen"
      @blur="handleBlur"
    >
      <template #item-leading="{ item }">
        <FormOptionLeading :option="renderOption ? undefined : item" />
      </template>
      <template #item-label="{ item }">
        <FormOptionItemLabel :option="item" :selected="false" :render="renderOption" />
      </template>
      <template #item-trailing="{ item }">
        <FormOptionSuffix v-if="!renderOption" :option="item" />
      </template>
      <template #content-bottom>
        <FormOptionMenuFooter :options="options" :disabled="disabled" />
      </template>
    </UInputMenu>
    <UInput
      v-else
      v-model="model"
      v-optional-maska="maskOptions"
      v-bind="controlProps"
      :ui="affixUi"
      :style="affixStyle"
      :class="controlClass"
      :type="fieldProps.inputType ?? 'text'"
      :placeholder="placeholder"
      :disabled="disabled"
      :maxlength="fieldProps.maxlength"
      :icon="fieldProps.icon"
      :trailing-icon="fieldProps.trailingIcon"
      :leading="hasLeading"
      :trailing="hasTrailing"
      @blur="handleBlur"
    >
      <template v-if="prefix" #leading>
        <span
          ref="leadingSlot"
          dir="rtl"
          class="block min-w-0 truncate text-sm text-muted"
          :title="prefix"
          data-form-prefix=""
          ><bdi dir="ltr">{{ prefix }}</bdi></span
        >
      </template>
      <template v-if="hasTrailing" #trailing>
        <span
          v-if="suffix"
          ref="trailingSlot"
          class="block min-w-0 truncate text-sm text-muted"
          :title="suffix"
          data-form-suffix=""
          >{{ suffix }}</span
        >
        <UButton
          v-if="showClear"
          icon="i-lucide-x"
          color="neutral"
          variant="link"
          size="xs"
          class="p-0"
          :aria-label="t('form.fields.text.clear')"
          data-form-clear=""
          @click="clear"
        />
      </template>
    </UInput>
  </DefineControl>

  <ReuseControl v-if="bare" />
  <FormFieldShell v-else :field="field" :path="path">
    <ReuseControl />
  </FormFieldShell>
</template>
