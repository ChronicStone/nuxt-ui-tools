import { afterEach, describe, expect, it } from 'vitest'

import { defineFormSchema } from '#ui-tools/form'

import { mountForm } from '../../dom/form/harness'
import type { FormHarness } from '../../dom/form/harness'
import { must } from '../../helpers/must'
import { settle } from '../dashboard/layout'

let harness: FormHarness | null = null

afterEach(() => {
  harness?.unmount()
  harness = null
})

describe('text field affixes', () => {
  it('starts the value after a long prefix and ends it before a suffix, without overlap', async () => {
    const schema = defineFormSchema({
      actions: [],
      fields: [
        {
          key: 'slug',
          label: 'Adresse',
          props: { prefix: 'www.vtest-france.fr/boutique/', suffix: 'EUR TTC' },
          type: 'text',
        },
      ],
    })
    harness = await mountForm({ input: { slug: 'toeic-listening-reading' }, schema })
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 50))
    await settle()

    const field = harness.field('slug').element
    const input = must(field.querySelector<HTMLInputElement>('input'))
    const prefix = must(field.querySelector<HTMLElement>('[data-form-prefix]'))
    const suffix = must(field.querySelector<HTMLElement>('[data-form-suffix]'))
    const box = input.getBoundingClientRect()
    const style = getComputedStyle(input)
    const textStart = box.left + Number.parseFloat(style.paddingLeft)
    const textEnd = box.right - Number.parseFloat(style.paddingRight)

    expect(textStart).toBeGreaterThanOrEqual(prefix.getBoundingClientRect().right)
    expect(textStart - prefix.getBoundingClientRect().right).toBeLessThan(16)
    expect(textEnd).toBeLessThanOrEqual(suffix.getBoundingClientRect().left)
  })
})
