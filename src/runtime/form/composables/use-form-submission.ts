import { computed, ref, shallowRef, watch } from 'vue'

import type {
  FormValue,
  FormApi,
  FormContextData,
  FormBand,
  FormBandClearOn,
  FormBandInput,
  FormErrorInput,
  FormObject,
  FormSubmitAction,
  FormSubmitHandler,
  FormSubmitHandlerResult,
  FormSubmitResult,
} from '../types'
import { isEqualFormValue } from '../utils/compare'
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

  function setFormError(error: FormErrorInput | null, options?: { clearOn?: FormBandClearOn }) {
    setFormBand(error === null ? null : toErrorBand(error, options))
  }

  function clearFormBand() {
    band.value = null
  }

  // A band is about the values that were sent: by default editing any of them makes it stale
  // (`clearOn`). A `loading` band locks the fields, so it never meets an edit.
  function clearOnEdit(paths: readonly string[] | null) {
    const current = band.value
    if (!current) return
    const rule = current.clearOn ?? 'change'
    if (rule === 'submit' || rule === 'never') return
    if (rule === 'change') {
      band.value = null
      return
    }
    if (paths && paths.some((edited) => rule.some((name) => touches(name, edited)))) {
      band.value = null
    }
  }

  // Committed values: covers every field type, whether or not it fires a native `input` event.
  watch(
    () => params.getOutput(),
    (next, previous) => {
      if (!band.value) return
      clearOnEdit(changedPaths(previous, next))
    },
    { flush: 'sync' },
  )

  /** Called with each native `input` event, so a keystroke clears before the value commits. */
  function noteFieldInput(path?: string | null) {
    clearOnEdit(path ? [path] : null)
  }

  async function submitHandler(
    externalSubmitHandler?: FormSubmitHandler<FormObject, TSubmitData>,
  ): Promise<FormSubmitHandlerResult<TSubmitData>> {
    if (actionPending.value) return { success: false }

    actionPending.value = 'submit'
    if (band.value?.clearOn !== 'never') band.value = null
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
    noteFieldInput,
    setFormBand,
    setFormError,
    submitHandler,
  }
}

function toBand(input: FormBandInput): FormBand {
  return {
    clearOn: input.clearOn,
    description: input.description,
    title: input.title,
    tone: input.tone,
  }
}

function toErrorBand(
  error: FormErrorInput,
  options?: { clearOn?: FormBandClearOn },
): FormBandInput {
  const clearOn = options?.clearOn
  if (isString(error)) return { clearOn, title: error, tone: 'error' }
  return { ...error, clearOn: error.clearOn ?? clearOn, tone: 'error' }
}

/** A listed field is touched by an edit of itself, of a parent object or of a child path. */
function touches(name: string, edited: string) {
  return name === edited || name.startsWith(`${edited}.`) || edited.startsWith(`${name}.`)
}

/** Top-level keys whose value differs between two outputs. */
function changedPaths(previous: FormObject | undefined, next: FormObject): string[] {
  const before = previous ?? {}
  const keys = new Set([...Object.keys(before), ...Object.keys(next)])
  return [...keys].filter((key) => !isEqualFormValue(before[key] ?? null, next[key] ?? null))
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
