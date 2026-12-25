<script setup lang="ts">
import URadioGroup from '@nuxt/ui/components/RadioGroup.vue'
import { computed } from 'vue'

import FormFieldShell from '../../components/renderer/form-field-shell.vue'
import { useFieldControl } from '../../composables/use-field-control'
import type { FormRadioCardField, FormValue } from '../../types'
import { formOptionKey, groupOptions } from '../../utils/options'
import type { OptionGroup } from '../../utils/options'
import { isBoolean, isNumber, isString } from '../../utils/predicate'
import ChoiceCardLabel from '../choice-card/choice-card-label.vue'
import {
  CHOICE_CARD_PROPS,
  choiceCardTone,
  choiceCardToneClass,
  useChoiceCard,
} from '../choice-card/use-choice-card'
import { choiceCardGroupAttrs } from '../choice-card/utils'

const props = defineProps<{
  field: FormRadioCardField
  path: readonly string[]
}>()

const { fieldProps, form, controlProps, disabled, handleBlur, options } = useFieldControl(
  () => props.field,
  () => props.path,
  { omit: CHOICE_CARD_PROPS },
)
const cards = useChoiceCard({
  custom: () => props.field.renderOption !== undefined,
  kind: 'radio',
  options: () => options.items.value,
  props: () => fieldProps.value,
  ui: () => controlProps.value.ui,
})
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
const optionByKey = computed(
  () => new Map(options.items.value.map((item) => [formOptionKey(item.value), item])),
)
const renderOption = computed(() => props.field.renderOption)
// A compact card renders its description itself, beside the icon, and a `renderOption` card
// renders all its content: the group draws no description for either. A toned card carries its
// tone's class, unless it is disabled: a disabled card stays neutral.
const items = computed(() =>
  options.items.value.map((item) => ({
    ...item,
    class: item.disabled ? undefined : choiceCardToneClass(choiceCardTone(item)),
    description: cards.compact.value || renderOption.value ? undefined : item.description,
  })),
)
// Options with a `group` are listed under their headings, one radio group per heading; the
// selection lives in the group of the selected option and the others show none.
const groups = computed(() => groupOptions(items.value))

function selectionOf(group: OptionGroup<(typeof items.value)[number]>) {
  return group.items.some((item) => item.value === model.value) ? model.value : undefined
}

function select(value: FormValue) {
  if (isString(value) || isNumber(value) || isBoolean(value)) model.value = value
}
</script>

<template>
  <FormFieldShell :field="field" :path="path">
    <div :class="cards.groupsClass.value">
      <URadioGroup
        v-for="(group, index) in groups"
        :key="group.key"
        :model-value="selectionOf(group)"
        v-bind="choiceCardGroupAttrs(controlProps, index)"
        value-key="value"
        label-key="label"
        variant="card"
        :legend="group.heading"
        :items="group.items"
        :orientation="cards.orientation.value"
        :indicator="cards.indicator.value"
        :ui="cards.ui.value"
        :style="cards.style.value"
        :disabled="disabled"
        @update:model-value="select"
        @blur="handleBlur"
      >
        <template #label="{ item }">
          <ChoiceCardLabel
            :label="item.label"
            :description="
              cards.compact.value
                ? optionByKey.get(formOptionKey(item.value))?.description
                : undefined
            "
            :icon="item.icon"
            :value="item.value"
            :tile="cards.tile.value"
            :compact="cards.compact.value"
            :mark="cards.mark.value"
            :selected="model === item.value"
            :toned="item.class !== undefined"
            :option="optionByKey.get(formOptionKey(item.value))"
            :render="renderOption"
            :ui="cards.ui.value"
          />
        </template>
      </URadioGroup>
    </div>
  </FormFieldShell>
</template>
