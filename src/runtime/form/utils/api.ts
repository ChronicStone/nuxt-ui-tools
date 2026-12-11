import type { FormApi, FormRuntime } from '../types'
import { pathSegments } from './path'

export function createPublicFormApi(runtime: FormRuntime): FormApi {
  return {
    clearError: (path) => runtime.clearError(path ? pathSegments(path) : undefined),
    clearFormBand: runtime.clearFormBand,
    close: runtime.close,
    focus: runtime.focusField,
    get: runtime.getValue,
    initial: runtime.getInitialValue,
    reset: runtime.reset,
    set: runtime.setValue,
    setError: (path, message, options) => runtime.setError(pathSegments(path), message, options),
    setFormBand: runtime.setFormBand,
    setFormError: runtime.setFormError,
    submit: async () => {
      await runtime.submit()
    },
    validate: runtime.validate,
  }
}
