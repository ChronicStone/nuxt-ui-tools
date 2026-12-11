import type { ResolvedFormOption } from '../types'

/**
 * Where a radio or checkbox sits beside its option. Options with an icon keep the icon first and
 * move the mark to the end, so the row reads icon, label, mark (the mark never sits between two
 * glyphs); other options keep the given side. A drawn mark (`hidden`, `corner`, `switch`) stays,
 * and so does the mark of a `table` list, whose rows line their checkboxes up on the left.
 */
export function choiceIndicator<T extends string | undefined>(
  indicator: T,
  options: readonly Pick<ResolvedFormOption, 'icon'>[],
  variant?: string,
): T | 'end' {
  if (variant === 'table') return indicator
  if (indicator !== undefined && indicator !== 'start') return indicator
  return options.some((option) => option.icon) ? 'end' : indicator
}
