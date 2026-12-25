<script setup lang="ts">
import URadioGroup from '@nuxt/ui/components/RadioGroup.vue'
import { computed } from 'vue'

import FormFieldShell from '../../components/renderer/form-field-shell.vue'
import FormChoiceChips from '../../components/utils/form-choice-chips.vue'
import FormOptionChoiceLabel from '../../components/utils/form-option-choice-label.vue'
import { useChoiceGroupItems } from '../../composables/use-choice-group-items'
import { useFieldControl } from '../../composables/use-field-control'
import { useFormUi } from '../../composables/use-form-ui'
import type { FormRadioField } from '../../types'
import { choiceIndicator } from '../../utils/choice-indicator'
import { formOptionKey } from '../../utils/options'
import { isBoolean, isNumber, isString } from '../../utils/predicate'
import { mergeFormUiClass } from '../../utils/ui'
import { CARD_SELECTED_RING } from '../card-selection'

const props = defineProps<{
  field: FormRadioField
  path: readonly string[]
}>()

const { fieldProps, form, controlProps, controlSize, disabled, handleBlur, options } =
  useFieldControl(
    () => props.field,
    () => props.path,
  )
const model = computed<string | number | boolean | undefined>({
  get: () => {
    const value = form.getValue(props.path)
    if (isString(value) || isNumber(value) || isBoolean(value)) {
      return value
    }
    return undefined
  },
  set: (value) => form.setValue(props.path, value),
})
const renderOption = computed(() => props.field.renderOption)
const formUi = useFormUi()
const chipsUi = computed(() => formUi.ui.value.chips?.ui)
const chosenKeys = computed(() => (model.value === undefined ? [] : [formOptionKey(model.value)]))
const { items, optionOf } = useChoiceGroupItems({
  custom: () => renderOption.value !== undefined,
  options,
  ui: () => controlProps.value.ui,
  valueOf: (option) => option.value,
})
/**
 * A radio group without an explicit variant is a list that flows inline; once an option carries a
 * description, the group is drawn as cards (one choice, its line under it), never as a stacked
 * list of label-and-paragraph rows.
 */
const variant = computed(() => {
  const chosen = fieldProps.value.variant
  // The chips draw themselves; the Nuxt UI group draws the other variants.
  if (chosen !== undefined && chosen !== 'chip') return chosen
  return items.value.some((item) => Boolean((item as { description?: unknown }).description))
    ? 'card'
    : 'list'
})
const groupUi = computed(() => ({
  ...controlProps.value.ui,
  item: mergeFormUiClass(
    variant.value === 'card' ? CARD_SELECTED_RING : undefined,
    controlProps.value.ui?.item,
  ),
}))
</script>

<template>
  <FormFieldShell v-slot="{ labelId }" :field="field" :path="path">
    <FormChoiceChips
      v-if="fieldProps.variant === 'chip'"
      v-bind="controlProps.id ? { id: controlProps.id } : {}"
      :options="options.items.value"
      :selected="chosenKeys"
      :multiple="false"
      :disabled="disabled"
      :labelledby="labelId"
      :size="controlSize"
      :ui="chipsUi"
      @toggle="(option) => (model = option.value)"
      @blur="handleBlur"
    />
    <URadioGroup
      v-else
      v-model="model"
      v-bind="controlProps"
      value-key="value"
      label-key="label"
      description-key="description"
      :items="items"
      :ui="groupUi"
      :variant="variant"
      :orientation="fieldProps.orientation"
      :indicator="choiceIndicator(fieldProps.indicator, options.items.value, variant)"
      :disabled="disabled"
      @blur="handleBlur"
    >
      <template #label="{ item }">
        <FormOptionChoiceLabel
          :option="optionOf(formOptionKey(item.value))"
          :selected="model === item.value"
          :render="renderOption"
        />
      </template>
    </URadioGroup>
  </FormFieldShell>
</template>
