import { computed, ref, shallowRef, watch } from 'vue'

import type {
  FormValue,
  FormApi,
  FormContextData,
  FormBand,
  FormBandInput,
  FormErrorInput,
  FormObject,
  FormSubmitAction,
  FormSubmitHandler,
  FormSubmitHandlerResult,
  FormSubmitResult,
} from '../types'
import { isRecord } from '../utils/path'
import { isFunction, isString } from '../utils/predicate'

export function useFormSubmission<TSubmitData = FormValue>(params: {
  validate: () => Promise<boolean>
  beforeNext?: () => Promise<boolean>
  focusFirstInvalid?: () => Promise<boolean>
  getOutput: () => FormObject
  getApi: () => FormApi
  getSchema: () => FormValue
  getContext: () => FormContextData
}) {
  const actionPending = ref<FormSubmitAction | null>(null)
  const band = shallowRef<FormBand | null>(null)

  function setFormBand(input: FormBandInput | null) {
    band.value = input === null ? null : toBand(input)
  }

  function setFormError(error: FormErrorInput | null) {
    setFormBand(error === null ? null : toErrorBand(error))
  }

  function clearFormBand() {
    band.value = null
  }

  // A band is about the values that were sent: editing any of them makes it stale. A `loading`
  // band locks the fields, so it never meets an edit.
  watch(
    () => params.getOutput(),
    () => {
      band.value = null
    },
    { flush: 'sync' },
  )

  async function submitHandler(
    externalSubmitHandler?: FormSubmitHandler<FormObject, TSubmitData>,
  ): Promise<FormSubmitHandlerResult<TSubmitData>> {
    if (actionPending.value) return { success: false }

    actionPending.value = 'submit'
    band.value = null
    try {
      const isValid = await params.validate()
      if (!isValid) {
        actionPending.value = null
        await params.focusFirstInvalid?.()
        return { success: false }
      }

      if (params.beforeNext) {
        actionPending.value = 'next'
        try {
          const beforeNextResult = await params.beforeNext()
          if (!beforeNextResult) return { success: false }
        } finally {
          actionPending.value = 'submit'
        }
      }

      const beforeSubmit = getBeforeSubmit(params.getSchema())
      const beforeResult = await beforeSubmit?.({
        api: params.getApi(),
        formData: params.getOutput(),
      })
      if (isCancelled(beforeResult)) return { success: false }

      const schemaSubmit = getSchemaSubmit(params.getSchema())
      await schemaSubmit?.({
        api: params.getApi(),
        ctx: params.getContext(),
        value: params.getOutput(),
      })

      const externalResult = await externalSubmitHandler?.({
        api: params.getApi(),
        formData: params.getOutput(),
      })
      showFailure(externalResult)
      return normalizeSubmitResult(externalResult)
    } finally {
      actionPending.value = null
    }
  }

  /** A handler that returns `{ success: false, error | band }` shows it inside the form. */
  function showFailure(result: FormSubmitResult<TSubmitData> | undefined) {
    if (!result || typeof result !== 'object' || result.success !== false) return
    if (result.band) setFormBand(result.band)
    else if (result.error) setFormError(result.error)
  }

  return {
    actionPending: computed(() => actionPending.value),
    clearFormBand,
    formBand: computed(() => band.value),
    setFormBand,
    setFormError,
    submitHandler,
  }
}

function toBand(input: FormBandInput): FormBand {
  return {
    description: input.description,
    title: input.title,
    tone: input.tone,
  }
}

function toErrorBand(error: FormErrorInput): FormBandInput {
  return isString(error) ? { title: error, tone: 'error' } : { ...error, tone: 'error' }
}

function normalizeSubmitResult<TSubmitData>(
  result: FormSubmitResult<TSubmitData> | undefined,
): FormSubmitHandlerResult<TSubmitData> {
  if (result === false) return { success: false }
  if (isRecord(result) && result.success === false) return { success: false }
  if (isSuccessfulSubmitResult<TSubmitData>(result)) {
    return { data: result.data, success: true }
  }
  return { success: true }
}

function isSuccessfulSubmitResult<TSubmitData>(
  result: FormSubmitResult<TSubmitData> | undefined,
): result is { success: true; data: TSubmitData } {
  return isRecord(result) && result.success === true
}

function isCancelled(result: FormSubmitResult<never> | undefined) {
  return result === false || (isRecord(result) && result.success === false)
}

function getBeforeSubmit(schema: FormValue): FormSubmitHandler<FormObject, never> | undefined {
  if (!isRecord(schema)) return
  const handler = Object.getOwnPropertyDescriptor(schema, 'onBeforeSubmit')?.value
  return isFunction(handler) ? handler : undefined
}

function getSchemaSubmit(schema: FormValue) {
  if (!isRecord(schema)) return
  const submit = Object.getOwnPropertyDescriptor(schema, 'submit')?.value
  return isFunction(submit) ? submit : undefined
}
