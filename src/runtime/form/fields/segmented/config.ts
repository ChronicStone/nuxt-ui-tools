import { defineFormFieldKind } from '../../utils/field-kind'

export const segmentedFieldKind = defineFormFieldKind({
  layout: { item: true },
  options: { enabled: true },
  state: 'stateful',
  transform: true,
  type: 'segmented',
  ui: { description: true, hint: true, label: true },
  validation: true,
})
