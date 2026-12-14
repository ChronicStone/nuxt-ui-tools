import { inject, provide } from 'vue'
import type { InjectionKey } from 'vue'

import type { ResolvedFormOption } from '../../types'

/**
 * Told when a text field nested under it fills itself from one of its suggestions: the tag field
 * turns the picked option into a tag at once, where typed text waits for Enter.
 */
export type FormTextPickHandler = (option: ResolvedFormOption) => void

const FORM_TEXT_PICK: InjectionKey<FormTextPickHandler> = Symbol('nut-form-text-pick')

export function provideFormTextPick(handler: FormTextPickHandler) {
  provide(FORM_TEXT_PICK, handler)
}

export function useFormTextPick() {
  return inject(FORM_TEXT_PICK, null)
}
