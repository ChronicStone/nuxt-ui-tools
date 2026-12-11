<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UCollapsible from '@nuxt/ui/components/Collapsible.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import { computed, ref, useId } from 'vue'

import { useUiToolsLocale } from '../../../i18n/use-locale'
import { useFormFieldBare } from '../../composables/use-form-field-chrome'
import FormFieldDescriptionScope from './form-field-description-scope.vue'
import { useFormRuntimeContext } from '../../composables/use-form-runtime'
import { useFormUi } from '../../composables/use-form-ui'
import type { FormField } from '../../types'
import { getSchemaDirtyCheck } from '../../utils/controls'
import { resolveFieldDisabledReason } from '../../utils/disabled'
import { createFormFieldInstance } from '../../utils/field-instance'
import { isFunction, isNumber, isString } from '../../utils/predicate'
import { resolveRequired } from '../../utils/state'
import { resolveFieldDescription, resolveFieldText, resolveFormText } from '../../utils/text'
import { mergeFormUiClass } from '../../utils/ui'
import FormFieldDescriptionAffordance from './form-field-description-affordance.vue'

const props = defineProps<{
  field: FormField
  path: readonly string[]
  inlineLabel?: boolean
}>()

const form = useFormRuntimeContext()
const formUi = useFormUi()
const bare = useFormFieldBare()
const field = computed(() => createFormFieldInstance(props.field))
const params = computed(() => form.getFieldCallbackParams(props.path, props.field))

const label = computed(() =>
  field.value.capability.has('label') && 'label' in props.field
    ? resolveFormText(props.field.label)
    : undefined,
)
const { t } = useUiToolsLocale()
const descriptionConfig = computed(() =>
  field.value.capability.has('description') && 'description' in props.field
    ? resolveFieldDescription(props.field.description, params.value)
    : undefined,
)
const description = computed(() =>
  descriptionConfig.value?.display === 'inline' ? descriptionConfig.value.text : undefined,
)
const descriptionTooltip = computed(() =>
  descriptionConfig.value?.display === 'tooltip' ? descriptionConfig.value : undefined,
)
const descriptionModal = computed(() =>
  descriptionConfig.value?.display === 'modal' ? descriptionConfig.value : undefined,
)
const labelPosition = computed(() => {
  const layout = 'layout' in props.field ? props.field.layout : undefined
  return layout?.labelPosition ?? form.currentLayout.value.labelPosition ?? 'top'
})
const labelWidth = computed(() => {
  const layout = 'layout' in props.field ? props.field.layout : undefined
  const width = layout?.labelWidth ?? form.currentLayout.value.labelWidth
  if (isNumber(width)) {
    return `${width}px`
  }
  return isString(width) ? width : undefined
})
const orientation = computed(() => (labelPosition.value === 'left' ? 'horizontal' : 'vertical'))
const shellStyle = computed(() =>
  orientation.value === 'horizontal' && labelWidth.value
    ? { '--nut-form-label-width': labelWidth.value }
    : undefined,
)
const hint = computed(() =>
  field.value.capability.has('hint') && 'hint' in props.field
    ? resolveFieldText(props.field.hint, params.value)
    : undefined,
)
const labelExtra = computed(() => {
  if (!field.value.capability.has('hint') || !('labelExtra' in props.field)) {
    return undefined
  }
  const value = props.field.labelExtra
  return isFunction(value) ? value() : value
})
const shellLabel = computed(() => (props.inlineLabel ? undefined : label.value))
/**
 * Id of the label text, given to the slot so a control whose own name is generic can point
 * `aria-labelledby` at it. Undefined while the shell draws no label.
 */
const labelId = useId()
const slotLabelId = computed(() => (shellLabel.value ? labelId : undefined))
/**
 * An inline description is drawn by the shell under the control, never between the label and the
 * input: a hint above would push the control down, so controls in one row would stop sharing a
 * line whatever their hints. Nuxt UI's own description slot (above the control) is not used.
 */
const shellDescription = computed(() => (props.inlineLabel ? undefined : description.value))
const shellHint = computed(() => (props.inlineLabel ? undefined : hint.value))
const shellLabelExtra = computed(() => (props.inlineLabel ? undefined : labelExtra.value))
const error = computed(() => form.getFieldError(props.path))
const pending = computed(() => form.getFieldApi(props.path, props.field).validation.pending())
const required = computed(() => {
  if (!field.value.capability.has('validation')) {
    return false
  }
  return resolveRequired(props.field, params.value)
})
const help = computed(() =>
  field.value.capability.has('hint') && 'help' in props.field
    ? resolveFieldText(props.field.help, params.value)
    : undefined,
)
const shellHelp = computed(() => (props.inlineLabel ? undefined : help.value))
// Why the field is disabled: shown with the help copy, only while the author's `disabled` holds.
const disabledReason = computed(() =>
  field.value.capability.has('hint')
    ? resolveFieldDisabledReason(props.field, params.value)
    : undefined,
)
const dirty = computed(
  () =>
    'dirtyCheck' in props.field &&
    (props.field.dirtyCheck === true || getSchemaDirtyCheck(form.schema.value)) &&
    form.dirtyPaths.value.includes(props.path.join('.')),
)
const open = ref<boolean>(!('collapsed' in props.field && props.field.collapsed === true))
const collapsible = computed(() => 'collapsible' in props.field && props.field.collapsible === true)
const fieldUi = computed(() => formUi.ui.value.field?.ui)
// A top label and its control stack with a gap, a little wider than the Nuxt UI `mt-1` margin.
const stacked = computed(
  () => orientation.value === 'vertical' && Boolean(shellLabel.value || shellDescription.value),
)
const nuxtFieldUi = computed(() => ({
  container: mergeFormUiClass(
    orientation.value === 'horizontal' ? 'min-w-0 flex-1' : stacked.value ? 'mt-0' : undefined,
    fieldUi.value?.container,
  ),
  description: fieldUi.value?.description,
  error: fieldUi.value?.error,
  help: fieldUi.value?.help,
  hint: fieldUi.value?.hint,
  label: fieldUi.value?.label,
  labelWrapper: mergeFormUiClass(
    orientation.value === 'horizontal' && labelWidth.value
      ? 'w-(--nut-form-label-width) shrink-0'
      : undefined,
    fieldUi.value?.labelWrapper,
  ),
  root: mergeFormUiClass(stacked.value ? 'flex flex-col gap-1.5' : undefined, fieldUi.value?.root),
  wrapper: fieldUi.value?.wrapper,
}))

function resetField() {
  form.getFieldApi(props.path, props.field).value.reset()
}

function renderLabelExtra() {
  return shellLabelExtra.value
}
</script>

<template>
  <template v-if="bare">
    <slot
      :label="label"
      :description="description"
      :hint="hint"
      :required="required"
      :label-id="slotLabelId"
      :description-tooltip="descriptionTooltip"
      :description-modal="descriptionModal"
    />
  </template>
  <UFormField
    v-else
    :name="path.join('.')"
    :label="shellLabel"
    :hint="shellLabelExtra === undefined || shellLabelExtra === null ? shellHint : undefined"
    :error="error"
    :help="shellHelp ?? disabledReason"
    :required="required"
    :size="formUi.controlSize.value"
    :orientation="orientation"
    :style="shellStyle"
    :ui="nuxtFieldUi"
  >
    <template v-if="shellLabel" #label>
      <span v-if="!descriptionTooltip && !descriptionModal" :id="labelId">{{ shellLabel }}</span>
      <span v-else class="inline-flex items-center gap-1.5">
        <span :id="labelId">{{ shellLabel }}</span>
        <FormFieldDescriptionAffordance
          :tooltip="descriptionTooltip"
          :modal="descriptionModal"
          :title="shellLabel"
        />
      </span>
    </template>
    <template v-if="shellLabelExtra !== undefined && shellLabelExtra !== null" #hint>
      <span :class="fieldUi?.labelExtra">
        <component :is="renderLabelExtra" />
      </span>
    </template>
    <template v-if="disabledReason" #help>
      <span v-if="shellHelp" class="block">{{ shellHelp }}</span>
      <span
        :class="
          mergeFormUiClass(
            'flex items-start gap-1.5',
            shellHelp ? 'mt-1' : undefined,
            fieldUi?.disabledReason,
          )
        "
        data-form-disabled-reason=""
      >
        <UIcon
          name="i-lucide-lock"
          aria-hidden="true"
          :class="mergeFormUiClass('mt-0.5 size-3.5 shrink-0', fieldUi?.disabledReasonIcon)"
        />
        <span>{{ disabledReason }}</span>
      </span>
    </template>
    <UCollapsible
      v-if="collapsible"
      v-model:open="open"
      :class="mergeFormUiClass('grid gap-2', fieldUi?.collapsible)"
    >
      <UButton
        color="neutral"
        variant="ghost"
        size="xs"
        :icon="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
        :class="mergeFormUiClass('justify-self-start', fieldUi?.collapseTrigger)"
      >
        {{ open ? t('form.fields.shell.collapse') : t('form.fields.shell.expand') }}
      </UButton>
      <template #content>
        <div :class="mergeFormUiClass('flex items-start gap-2', fieldUi?.body)">
          <div :class="mergeFormUiClass('min-w-0 flex-1', fieldUi?.content)">
            <FormFieldDescriptionScope v-slot="{ descriptionId }" :description="shellDescription">
              <slot
                :label="label"
                :description="description"
                :hint="hint"
                :required="required"
                :label-id="slotLabelId"
                :description-tooltip="descriptionTooltip"
                :description-modal="descriptionModal"
              />
              <p
                v-if="shellDescription"
                :id="descriptionId"
                :class="mergeFormUiClass('mt-1.5 text-sm text-muted', fieldUi?.description)"
                data-form-field-description=""
              >
                {{ shellDescription }}
              </p>
            </FormFieldDescriptionScope>
          </div>
          <UIcon
            v-if="pending"
            name="i-lucide-loader-circle"
            aria-hidden="true"
            :class="
              mergeFormUiClass('mt-2 size-4 shrink-0 animate-spin text-muted', fieldUi?.pending)
            "
          />
          <UButton
            v-if="dirty"
            icon="i-lucide-rotate-ccw"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="t('form.fields.shell.reset')"
            :class="fieldUi?.reset"
            @click="resetField"
          />
        </div>
      </template>
    </UCollapsible>
    <div v-else :class="mergeFormUiClass('flex items-start gap-2', fieldUi?.body)">
      <div :class="mergeFormUiClass('min-w-0 flex-1', fieldUi?.content)">
        <FormFieldDescriptionScope v-slot="{ descriptionId }" :description="shellDescription">
          <slot
            :label="label"
            :description="description"
            :hint="hint"
            :required="required"
            :label-id="slotLabelId"
            :description-tooltip="descriptionTooltip"
            :description-modal="descriptionModal"
          />
          <p
            v-if="shellDescription"
            :id="descriptionId"
            :class="mergeFormUiClass('mt-1.5 text-sm text-muted', fieldUi?.description)"
            data-form-field-description=""
          >
            {{ shellDescription }}
          </p>
        </FormFieldDescriptionScope>
      </div>
      <UIcon
        v-if="pending"
        name="i-lucide-loader-circle"
        aria-hidden="true"
        :class="mergeFormUiClass('mt-2 size-4 shrink-0 animate-spin text-muted', fieldUi?.pending)"
      />
      <UButton
        v-if="dirty"
        icon="i-lucide-rotate-ccw"
        color="neutral"
        variant="ghost"
        size="xs"
        :aria-label="t('form.fields.shell.reset')"
        :class="fieldUi?.reset"
        @click="resetField"
      />
    </div>
  </UFormField>
</template>
