import { describe, expect, it } from 'vitest'

import { defineFormSchema } from '#ui-tools/form'

import { mountForm } from './harness'

const schema = defineFormSchema({
  steps: [
    { key: 'choose', title: 'Choisir', fields: [{ key: 'name', label: 'Nom', type: 'text' }] },
    { key: 'review', title: 'Vérifier', fields: [{ key: 'note', label: 'Note', type: 'text' }] },
  ],
})

describe('form stepper', () => {
  it('lists the steps as a numbered line, marks the current one, and draws no badge', async () => {
    const harness = await mountForm({ schema })
    const stepper = harness.wrapper.find('ol[aria-label="Étapes"]')
    const items = stepper.findAll('li')

    expect(items.map((item) => item.text().replace(/\s+/g, ' ').trim())).toEqual([
      '1 Choisir',
      '·2 Vérifier',
    ])
    expect(items[0]?.attributes('aria-current')).toBe('step')
    expect(items[1]?.attributes('aria-current')).toBeUndefined()
    expect(stepper.find('[data-slot="base"]').exists()).toBe(false)
    harness.unmount()
  })
})
