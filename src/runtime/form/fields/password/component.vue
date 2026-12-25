<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UPopover from '@nuxt/ui/components/Popover.vue'
import { computed, ref } from 'vue'

import { useUiToolsLocale } from '../../../i18n/use-locale'
import FormFieldShell from '../../components/renderer/form-field-shell.vue'
import { useFieldControl } from '../../composables/use-field-control'
import type { ResolvedFieldProps } from '../../composables/use-field-control'
import type { FormPasswordField, FormPasswordRequirement } from '../../types'
import { isObject, isString } from '../../utils/predicate'
import { resolveFormText } from '../../utils/text'
import FormPasswordRequirements from './password-requirements.vue'

const props = defineProps<{
  field: FormPasswordField
  path: readonly string[]
  bare?: boolean
}>()

const { t } = useUiToolsLocale()
const { fieldProps, form, controlProps, controlSize, disabled, handleBlur, placeholder } =
  useFieldControl(
    () => props.field,
    () => props.path,
    { omit: ['requirements', 'requirementsDisplay', 'visibilityToggle'] },
  )
type PasswordVisibilityConfig = Exclude<
  NonNullable<ResolvedFieldProps<FormPasswordField>['visibilityToggle']>,
  boolean
>

const visible = ref(false)
const requirementsOpen = ref(false)
const visibilityToggleEnabled = computed(() => fieldProps.value.visibilityToggle !== false)
const visibilityToggleConfig = computed(() =>
  isPasswordVisibilityConfig(fieldProps.value.visibilityToggle)
    ? fieldProps.value.visibilityToggle
    : undefined,
)
const inputType = computed(() => (visible.value ? 'text' : 'password'))
const requirements = computed<readonly FormPasswordRequirement[]>(() =>
  Array.isArray(fieldProps.value.requirements) ? fieldProps.value.requirements : [],
)
const requirementsDisplay = computed(() => fieldProps.value.requirementsDisplay ?? 'inline')
const requirementsPopover = computed(() => requirementsDisplay.value === 'popover')
const requirementsInline = computed(() => requirementsDisplay.value === 'inline')
const requirementResults = computed(() => {
  const value = model.value ?? ''

  return requirements.value.map((requirement) => ({
    key: requirement.key,
    label: resolveFormText(requirement.label) ?? requirement.key,
    passed: requirement.validate(value),
  }))
})
const passedRequirementCount = computed(
  () => requirementResults.value.filter((requirement) => requirement.passed).length,
)
const visibilityLabel = computed(() => {
  const configured = visible.value
    ? visibilityToggleConfig.value?.hideLabel
    : visibilityToggleConfig.value?.showLabel
  return (
    resolveFormText(configured) ??
    t(visible.value ? 'form.fields.password.hide' : 'form.fields.password.show')
  )
})
const visibilityIcon = computed(() =>
  visible.value
    ? (visibilityToggleConfig.value?.hideIcon ?? 'i-lucide-eye-off')
    : (visibilityToggleConfig.value?.showIcon ?? 'i-lucide-eye'),
)
function isPasswordVisibilityConfig(
  value: ResolvedFieldProps<FormPasswordField>['visibilityToggle'],
): value is PasswordVisibilityConfig {
  return isObject(value)
}

/**
 * The popover only follows the field: the input is its anchor, not a trigger, since a text field takes
 * no `aria-expanded`. The focus stays in the field while it opens.
 */
const requirementsContent = computed(() => ({
  align: 'start' as const,
  'aria-label': t('form.fields.password.requirements'),
  onOpenAutoFocus: (event: Event) => event.preventDefault(),
  side: 'bottom' as const,
  sideOffset: 8,
}))

function handleInputBlur(event: FocusEvent) {
  requirementsOpen.value = false
  handleBlur(event)
}

const model = computed<string | undefined>({
  get: () => {
    const value = form.getValue(props.path)
    return isString(value) ? value : undefined
  },
  set: (value) => form.setValue(props.path, value ?? null),
})
</script>

<template>
  <div v-if="bare" class="w-full">
    <UPopover
      :open="requirementsPopover && requirementsOpen && requirements.length > 0"
      :content="requirementsContent"
      :ui="{ content: 'w-[min(22rem,calc(100vw-2rem))] p-3.5' }"
    >
      <template #anchor>
        <UInput
          v-model="model"
          v-bind="controlProps"
          class="w-full"
          :type="inputType"
          :placeholder="placeholder"
          :disabled="disabled"
          @focus="requirementsOpen = true"
          @blur="handleInputBlur"
        >
          <template v-if="visibilityToggleEnabled" #trailing>
            <UButton
              type="button"
              color="neutral"
              variant="link"
              :size="controlSize"
              :icon="visibilityIcon"
              :aria-label="visibilityLabel"
              :title="visibilityLabel"
              :aria-pressed="visible"
              :disabled="disabled"
              :ui="{ base: 'min-h-6 min-w-6 justify-center p-0' }"
              @mousedown.prevent
              @click="visible = !visible"
            />
          </template>
        </UInput>
      </template>

      <template #content>
        <FormPasswordRequirements
          variant="popover"
          :results="requirementResults"
          :passed="passedRequirementCount"
        />
      </template>
    </UPopover>
    <FormPasswordRequirements
      v-if="requirementsInline && requirements.length > 0"
      variant="inline"
      :results="requirementResults"
      :passed="passedRequirementCount"
    />
  </div>
  <FormFieldShell v-else :field="field" :path="path">
    <UPopover
      :open="requirementsPopover && requirementsOpen && requirements.length > 0"
      :content="requirementsContent"
      :ui="{ content: 'w-[min(22rem,calc(100vw-2rem))] p-3.5' }"
    >
      <template #anchor>
        <UInput
          v-model="model"
          v-bind="controlProps"
          class="w-full"
          :type="inputType"
          :placeholder="placeholder"
          :disabled="disabled"
          @focus="requirementsOpen = true"
          @blur="handleInputBlur"
        >
          <template v-if="visibilityToggleEnabled" #trailing>
            <UButton
              type="button"
              color="neutral"
              variant="link"
              :size="controlSize"
              :icon="visibilityIcon"
              :aria-label="visibilityLabel"
              :title="visibilityLabel"
              :aria-pressed="visible"
              :disabled="disabled"
              :ui="{ base: 'min-h-6 min-w-6 justify-center p-0' }"
              @mousedown.prevent
              @click="visible = !visible"
            />
          </template>
        </UInput>
      </template>

      <template #content>
        <FormPasswordRequirements
          variant="popover"
          :results="requirementResults"
          :passed="passedRequirementCount"
        />
      </template>
    </UPopover>
    <FormPasswordRequirements
      v-if="requirementsInline && requirements.length > 0"
      variant="inline"
      :results="requirementResults"
      :passed="passedRequirementCount"
    />
  </FormFieldShell>
</template>

<style>
[data-reka-popper-content-wrapper]:has([data-form-password-requirements]),
[data-reka-popper-content-wrapper]:has([data-form-password-requirements]) > * {
  pointer-events: none;
}
</style>
