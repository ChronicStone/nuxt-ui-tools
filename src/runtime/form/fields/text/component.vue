<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { useResizeObserver } from '@vueuse/core'
import { vMaska } from 'maska/vue'
import { computed, ref } from 'vue'
import type { Directive } from 'vue'

import { useUiToolsLocale } from '../../../i18n/use-locale'
import FormFieldShell from '../../components/renderer/form-field-shell.vue'
import { useFieldControl } from '../../composables/use-field-control'
import type { FormValue, FormTextField } from '../../types'
import { applyTextMask, maskDirectiveOptions, stripTextMask } from '../../utils/mask'
import { isString } from '../../utils/predicate'
import { resolveFormText } from '../../utils/text'
import { mergeFormUiClass } from '../../utils/ui'

const props = defineProps<{
  field: FormTextField
  path: readonly string[]
  bare?: boolean
}>()

const { t } = useUiToolsLocale()
const { fieldProps, form, controlProps, disabled, handleBlur, placeholder } = useFieldControl(
  () => props.field,
  () => props.path,
  { omit: ['inputType', 'prefix', 'suffix', 'mono', 'clearable', 'mask', 'maskOutput'] },
)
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
  <UInput
    v-if="bare"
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
  <FormFieldShell v-else :field="field" :path="path">
    <UInput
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
  </FormFieldShell>
</template>
