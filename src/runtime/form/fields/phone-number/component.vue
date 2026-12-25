<script lang="ts">
import { getCountries, getCountryCallingCode } from 'libphonenumber-js'
import type { CountryCode } from 'libphonenumber-js'

import type { FormPhoneCountryOption } from './types'

let cachedCountryOptions: FormPhoneCountryOption[] | undefined

function toFlagEmoji(code: CountryCode) {
  return [...code]
    .map((character) => String.fromCodePoint(127_397 + character.charCodeAt(0)))
    .join('')
}

function getAllCountryOptions(): FormPhoneCountryOption[] {
  if (!cachedCountryOptions) {
    cachedCountryOptions = getCountries()
      .map((code) => {
        const dialCode = `+${getCountryCallingCode(code)}`
        const flag = toFlagEmoji(code)
        return {
          code,
          dialCode,
          flag,
          label: `${flag} ${dialCode}`,
          value: code,
        }
      })
      .sort((left, right) => left.label.localeCompare(right.label))
  }
  return cachedCountryOptions
}
</script>

<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UFieldGroup from '@nuxt/ui/components/FieldGroup.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'
import { parsePhoneNumberFromString, validatePhoneNumberLength } from 'libphonenumber-js'
import { computed, onMounted, ref, useId, watch } from 'vue'

import { useUiToolsLocale } from '../../../i18n/use-locale'
import FormFieldShell from '../../components/renderer/form-field-shell.vue'
import { useFieldControl } from '../../composables/use-field-control'
import { useFormUi } from '../../composables/use-form-ui'
import type { FormValue } from '../../types'
import { isFunction, isString } from '../../utils/predicate'
import { mergeFormUiClass } from '../../utils/ui'
import type { FormPhoneNumberField } from './types'

const props = defineProps<{
  field: FormPhoneNumberField
  path: readonly string[]
}>()

const { locale, t } = useUiToolsLocale()
const { fieldProps, form, controlProps, disabled, handleBlur, interactionOwnerClass, placeholder } =
  useFieldControl(
    () => props.field,
    () => props.path,
  )
const formUi = useFormUi()
const countryCode = ref<CountryCode | undefined>(undefined)
const phoneValue = ref<string>('')
const syncingFromExternal = ref<boolean>(false)
// The country and number last read from the form value. Vue runs the watcher below after the
// read has finished, so a flag alone lets the read write a reformatted value back and the form
// turns dirty on open; comparing with this pair keeps a read from ever writing.
const externalPair = ref<string | null>(null)
const syncingToForm = ref<boolean>(false)
const mounted = ref<boolean>(false)
const controlId = useId()

const countryOptions = computed<FormPhoneCountryOption[]>(() => {
  const all = getAllCountryOptions()
  const allowed = fieldProps.value.countryCodes
  if (!allowed) {
    return all
  }
  return all.filter((option) =>
    isFunction(allowed) ? allowed(option) : allowed.includes(option.code),
  )
})
const selectedCountry = computed(() =>
  countryOptions.value.find((option) => option.value === countryCode.value),
)
const processedValue = computed(() => {
  if (!phoneValue.value || !countryCode.value) {
    return { valid: false, value: null }
  }

  const parsed = parsePhoneNumberFromString(phoneValue.value, countryCode.value)
  if (!parsed?.isValid() || !parsed.country || parsed.country !== countryCode.value) {
    return { valid: false, value: null }
  }
  if (
    fieldProps.value.numberType?.length &&
    !fieldProps.value.numberType.includes(parsed.getType())
  ) {
    return { valid: false, value: null }
  }

  return { valid: true, value: formatPhoneNumber(parsed) }
})

const inputError = computed<string | null>(() => {
  if (!phoneValue.value || !countryCode.value || processedValue.value.valid) {
    return null
  }
  return validatePhoneNumberLength(phoneValue.value, countryCode.value) === 'TOO_SHORT'
    ? t('form.validation.phoneIncomplete')
    : t('form.validation.phoneInvalid')
})

watch(
  [() => props.path, inputError],
  ([path, message], _previous, onCleanup) => {
    form.setInputError(path, message)
    onCleanup(() => form.setInputError(path, null))
  },
  { immediate: true },
)

onMounted(() => {
  syncFromExternalValue(form.getValue(props.path))
  if (!countryCode.value) {
    countryCode.value = resolveDefaultCountryCode()
  }
  externalPair.value = currentPair()
  mounted.value = true
})

watch(
  () => form.getValue(props.path),
  (value) => {
    if (syncingToForm.value) {
      return
    }
    syncFromExternalValue(value)
  },
)

watch([phoneValue, countryCode], () => {
  if (!mounted.value || syncingFromExternal.value || currentPair() === externalPair.value) {
    return
  }
  syncToFormValue()
})

watch(countryCode, (current, previous) => {
  if (!mounted.value || !previous || !current || current === previous) {
    return
  }
  if (fieldProps.value.resetOnCountryChange ?? true) {
    phoneValue.value = ''
  }
})

function resolveDefaultCountryCode() {
  const stored = fieldProps.value.storedCountryCode
  if (stored && isCountryCodeAvailable(stored)) {
    return stored
  }

  const configured = fieldProps.value.defaultCountryCode
  if (configured && configured !== 'detect' && isCountryCodeAvailable(configured)) {
    return configured
  }

  const localeRegion = resolveLocaleRegionCode()
  if (localeRegion && isCountryCodeAvailable(localeRegion)) {
    return localeRegion
  }

  return countryOptions.value[0]?.value
}

function resolveLocaleRegionCode() {
  const segments = locale.value.code.split('-')
  const region = segments.length > 1 ? segments.at(-1)?.toUpperCase() : undefined
  if (!region) {
    return
  }

  return getCountries().find((code) => code === region)
}

function isCountryCodeAvailable(code: CountryCode) {
  return countryOptions.value.some((option) => option.value === code)
}

function syncFromExternalValue(value: FormValue) {
  syncingFromExternal.value = true

  if (!isString(value) || !value) {
    phoneValue.value = ''
    countryCode.value = resolveDefaultCountryCode()
    externalPair.value = currentPair()
    syncingFromExternal.value = false
    return
  }

  const parsed = parsePhoneNumberFromString(value)
  if (parsed?.country && isCountryCodeAvailable(parsed.country)) {
    countryCode.value = parsed.country
    phoneValue.value = parsed.formatNational()
    externalPair.value = currentPair()
    syncingFromExternal.value = false
    return
  }

  countryCode.value = resolveDefaultCountryCode()
  phoneValue.value = value
  externalPair.value = currentPair()
  syncingFromExternal.value = false
}

function currentPair() {
  return `${countryCode.value ?? ''}|${phoneValue.value}`
}

function syncToFormValue() {
  syncingToForm.value = true
  externalPair.value = null
  form.setValue(props.path, phoneValue.value ? (processedValue.value.value ?? '') : null)

  if (processedValue.value.valid && fieldProps.value.displayFormat !== 'raw' && countryCode.value) {
    const parsed = parsePhoneNumberFromString(phoneValue.value, countryCode.value)
    if (parsed?.isValid()) {
      phoneValue.value = parsed.formatNational()
    }
  }

  queueMicrotask(() => {
    syncingToForm.value = false
  })
}

function clearPhone() {
  phoneValue.value = ''
  form.setValue(props.path, null)
}

function formatPhoneNumber(parsed: NonNullable<ReturnType<typeof parsePhoneNumberFromString>>) {
  if (fieldProps.value.format === 'national') {
    return parsed.formatNational()
  }
  if (fieldProps.value.format === 'uri') {
    return parsed.getURI()
  }
  if (fieldProps.value.format === 'e164') {
    return parsed.number
  }
  return parsed.formatInternational()
}
</script>

<template>
  <FormFieldShell :field="field" :path="path">
    <UFieldGroup
      :size="formUi.controlSize.value"
      :class="
        mergeFormUiClass('w-full', formUi.ui.value.group?.ui?.root, formUi.ui.value.group?.ui?.base)
      "
    >
      <USelectMenu
        v-model="countryCode"
        :id="`${controlId}-country`"
        :aria-label="t('form.fields.phone.country')"
        class="w-auto min-w-[5.75rem] shrink-0"
        value-key="value"
        label-key="label"
        :items="countryOptions"
        :size="formUi.controlSize.value"
        :disabled="disabled"
        :search-input="true"
        :ui="{
          // The focused (or open) half sits above its neighbour, so its focus ring is not cut.
          base: 'relative w-auto min-w-[5.75rem] focus-visible:z-[1] data-[state=open]:z-[1]',
          content: interactionOwnerClass,
        }"
      />
      <UInput
        v-model="phoneValue"
        v-bind="controlProps"
        :id="`${controlId}-number`"
        :aria-label="t('form.fields.phone.number')"
        class="min-w-0 flex-1 focus-within:z-[1]"
        type="tel"
        :placeholder="placeholder"
        :disabled="disabled || !selectedCountry"
        @blur="handleBlur"
      >
        <template v-if="phoneValue && countryCode" #trailing>
          <div class="flex items-center gap-1">
            <UIcon
              v-if="fieldProps.validityIndicator !== false"
              :name="processedValue.valid ? 'i-lucide-circle-check' : 'i-lucide-circle-x'"
              class="size-4"
              :class="processedValue.valid ? 'text-success' : 'text-error'"
            />
            <UButton
              v-if="fieldProps.clearable === true"
              type="button"
              color="neutral"
              variant="link"
              size="xs"
              icon="i-lucide-x"
              :aria-label="t('form.fields.phone.clear')"
              :disabled="disabled"
              :ui="{ base: 'p-0' }"
              @mousedown.prevent
              @click.stop="clearPhone"
            />
          </div>
        </template>
      </UInput>
    </UFieldGroup>
  </FormFieldShell>
</template>
