<script setup lang="ts">
import UCheckboxGroup from '@nuxt/ui/components/CheckboxGroup.vue'
import { computed } from 'vue'

import FormFieldShell from '../../components/renderer/form-field-shell.vue'
import FormChoiceChips from '../../components/utils/form-choice-chips.vue'
import FormOptionChoiceLabel from '../../components/utils/form-option-choice-label.vue'
import { useChoiceGroupItems } from '../../composables/use-choice-group-items'
import { useFieldControl } from '../../composables/use-field-control'
import { useFormUi } from '../../composables/use-form-ui'
import type {
  FormValue,
  FormCheckboxGroupField,
  FormOptionValue,
  ResolvedFormOption,
} from '../../types'
import { choiceIndicator } from '../../utils/choice-indicator'
import { formOptionKey } from '../../utils/options'
import { isBoolean, isNumber, isString, isUndefined } from '../../utils/predicate'
import { mergeFormUiClass } from '../../utils/ui'
import { CARD_SELECTED_RING } from '../card-selection'

const props = defineProps<{
  field: FormCheckboxGroupField
  path: readonly string[]
}>()

const { fieldProps, form, controlProps, controlSize, disabled, handleBlur, options } =
  useFieldControl(
    () => props.field,
    () => props.path,
  )
const valueByKey = computed<Map<string, FormOptionValue>>(
  () => new Map(options.items.value.map((item) => [formOptionKey(item.value), item.value])),
)
const model = computed<string[]>({
  get: () => {
    const value = form.getValue(props.path)
    return Array.isArray(value) ? value.filter(isOptionValue).map(formOptionKey) : []
  },
  set: (value) =>
    form.setValue(
      props.path,
      value.flatMap((key) => {
        const optionValue = valueByKey.value.get(key)
        return isUndefined(optionValue) ? [] : [optionValue]
      }),
    ),
})
const renderOption = computed(() => props.field.renderOption)
const formUi = useFormUi()
/** The chips draw themselves; the Nuxt UI group draws the other variants. */
const groupVariant = computed(() =>
  fieldProps.value.variant === undefined || fieldProps.value.variant === 'chip'
    ? 'list'
    : fieldProps.value.variant,
)
const chipsUi = computed(() => formUi.ui.value.chips?.ui)

/** A chip adds or removes its option, keeping the order of the options. */
function toggleChip(option: ResolvedFormOption) {
  const key = formOptionKey(option.value)
  const next = model.value.includes(key)
    ? model.value.filter((entry) => entry !== key)
    : [...model.value, key]
  model.value = options.items.value
    .map((item) => formOptionKey(item.value))
    .filter((entry) => next.includes(entry))
}
const { items, optionOf } = useChoiceGroupItems({
  custom: () => renderOption.value !== undefined,
  options,
  ui: () => controlProps.value.ui,
  valueOf: (option) => formOptionKey(option.value),
})
const groupUi = computed(() => ({
  ...controlProps.value.ui,
  fieldset: mergeFormUiClass(
    controlProps.value.ui?.fieldset,
    fieldProps.value.orientation === 'horizontal' ? 'flex-wrap' : undefined,
  ),
  item: mergeFormUiClass(
    fieldProps.value.variant === 'card' ? CARD_SELECTED_RING : undefined,
    controlProps.value.ui?.item,
  ),
}))

function isOptionValue(value: FormValue): value is FormOptionValue {
  return isString(value) || isNumber(value) || isBoolean(value)
}
</script>

<template>
  <FormFieldShell v-slot="{ labelId }" :field="field" :path="path">
    <FormChoiceChips
      v-if="fieldProps.variant === 'chip'"
      v-bind="controlProps.id ? { id: controlProps.id } : {}"
      :options="options.items.value"
      :selected="model"
      :multiple="true"
      :disabled="disabled"
      :labelledby="labelId"
      :size="controlSize"
      :ui="chipsUi"
      @toggle="toggleChip"
      @blur="handleBlur"
    />
    <UCheckboxGroup
      v-else
      v-model="model"
      v-bind="controlProps"
      :items="items"
      value-key="value"
      label-key="label"
      description-key="description"
      :orientation="fieldProps.orientation"
      :ui="groupUi"
      :variant="groupVariant"
      :indicator="choiceIndicator(fieldProps.indicator, options.items.value, fieldProps.variant)"
      :disabled="disabled"
      @blur="handleBlur"
    >
      <template #label="{ item }">
        <FormOptionChoiceLabel
          :option="optionOf(item.value)"
          :selected="model.includes(item.value)"
          :render="renderOption"
        />
      </template>
    </UCheckboxGroup>
  </FormFieldShell>
</template>
