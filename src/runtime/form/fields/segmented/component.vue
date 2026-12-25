<script setup lang="ts">
import { computed } from 'vue'

import FormFieldShell from '../../components/renderer/form-field-shell.vue'
import FormSegmentedControl from '../../components/utils/form-segmented-control.vue'
import { useFieldControl } from '../../composables/use-field-control'
import { useFormUi } from '../../composables/use-form-ui'
import type { FormOptionValue, FormSegmentedField } from '../../types'
import { isBoolean, isNumber, isString } from '../../utils/predicate'

const props = defineProps<{
  field: FormSegmentedField
  path: readonly string[]
}>()

const { fieldProps, form, controlProps, controlSize, disabled, handleBlur, options } =
  useFieldControl(
    () => props.field,
    () => props.path,
    { omit: ['ui', 'size', 'variant', 'color'] },
  )
const formUi = useFormUi()
const ui = computed(() => formUi.ui.value.segmented?.ui)

const model = computed<FormOptionValue | null>({
  get: () => {
    const value = form.getValue(props.path)
    return isString(value) || isNumber(value) || isBoolean(value) ? value : null
  },
  set: (value) => form.setValue(props.path, value),
})
const items = computed(() =>
  options.items.value.map((option) => ({
    disabled: option.disabled,
    icon: option.icon,
    label: option.label,
    value: option.value,
  })),
)
</script>

<template>
  <FormFieldShell v-slot="{ labelId }" :field="field" :path="path">
    <FormSegmentedControl
      v-model="model"
      v-bind="controlProps"
      :items="items"
      :width="fieldProps.width"
      :size="fieldProps.size ?? controlSize"
      :disabled="disabled"
      :labelledby="labelId"
      :ui="ui"
      @blur="handleBlur"
    />
  </FormFieldShell>
</template>
