import { describe, expect, it } from 'vitest'

import { choiceIndicator } from '#ui-tools/form/utils/choice-indicator'

describe('choice indicator', () => {
  it('moves the mark to the end when an option has an icon', () => {
    expect(choiceIndicator(undefined, [{ icon: 'i-lucide-shield' }, {}])).toBe('end')
    expect(choiceIndicator('start', [{ icon: 'i-lucide-shield' }])).toBe('end')
  })

  it('keeps the given side without icons, and a drawn mark always', () => {
    expect(choiceIndicator('start', [{}])).toBe('start')
    expect(choiceIndicator(undefined, [{}])).toBeUndefined()
    expect(choiceIndicator('corner', [{ icon: 'i-lucide-shield' }])).toBe('corner')
    expect(choiceIndicator('hidden', [{ icon: 'i-lucide-shield' }])).toBe('hidden')
  })

  it('keeps the checkboxes of a table list on the left', () => {
    expect(choiceIndicator(undefined, [{ icon: 'i-lucide-shield' }], 'table')).toBeUndefined()
  })
})
