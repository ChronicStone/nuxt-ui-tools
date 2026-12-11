/**
 * The dotted path of the field an `input` event came from (`data-form-field` on the field
 * wrapper), or `null` when the event did not come from inside a field.
 */
export function fieldPathOfInput(event: Event): string | null {
  const target = event.target
  if (!(target instanceof Element)) return null
  return target.closest('[data-form-field]')?.getAttribute('data-form-field') ?? null
}
