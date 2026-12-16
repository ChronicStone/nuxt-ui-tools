import { describe, expect, it } from 'vitest'

import { defineFormSchema } from '#ui-tools/form'

import { mountForm } from './harness'
import type { FormHarness } from './harness'

function schema(multiple = false) {
  return defineFormSchema({
    actions: [],
    fields: [
      {
        key: 'target',
        options: [
          {
            children: [
              { icon: 'i-lucide-folder', label: 'Guides', value: 'guides' },
              { disabled: true, icon: 'i-lucide-folder', label: 'Current', value: 'current' },
            ],
            icon: 'i-lucide-folder-root',
            label: 'Root',
            value: 'root',
          },
        ],
        props: multiple ? { multiple: true } : {},
        type: 'tree-select',
      },
    ],
  })
}

async function open(harness: FormHarness) {
  await harness.field('target').find('[data-ui-trigger]').trigger('click')
  await harness.flush()
  await harness.field('target').find('[data-form-tree-toggle]').trigger('click')
  await harness.flush()
}

const row = (harness: FormHarness, key: string) =>
  harness.field('target').find(`[data-ui-tree-row="${key}"] [data-form-tree-row]`)

describe('tree rows', () => {
  it('reads like a file tree: the chevron first, a same-size slot on a leaf, no radio for one choice', async () => {
    const harness = await mountForm({ schema: schema() })
    await open(harness)

    const parent = row(harness, 'string:root')
    expect(parent.element.firstElementChild?.hasAttribute('data-form-tree-toggle')).toBe(true)
    const leaf = row(harness, 'string:guides')
    expect(leaf.element.firstElementChild?.getAttribute('aria-hidden')).toBe('true')
    expect(harness.field('target').find('[role="radio"]').exists()).toBe(false)
  })

  it('picks a row by clicking it; a disabled row cannot be picked', async () => {
    const harness = await mountForm({ schema: schema() })
    await open(harness)

    await row(harness, 'string:current').trigger('click')
    await harness.flush()
    expect(harness.output().target ?? null).toBeNull()

    await row(harness, 'string:guides').trigger('click')
    await harness.flush()
    expect(harness.output().target).toBe('guides')
  })

  it('picks a row with Enter or Space, like a click', async () => {
    const harness = await mountForm({ schema: schema() })
    await open(harness)

    await row(harness, 'string:current').trigger('keydown', { key: 'Enter' })
    await harness.flush()
    expect(harness.output().target ?? null).toBeNull()

    await row(harness, 'string:guides').trigger('keydown', { key: 'Enter' })
    await harness.flush()
    expect(harness.output().target).toBe('guides')
  })

  it('checks a row with Space when several can be chosen', async () => {
    const harness = await mountForm({ schema: schema(true) })
    await open(harness)

    await row(harness, 'string:guides').trigger('keydown', { key: ' ' })
    await harness.flush()
    expect(harness.output().target).toEqual(['guides'])
  })

  it('keeps a checkbox for several choices, after the chevron slot', async () => {
    const harness = await mountForm({ schema: schema(true) })
    await open(harness)

    const leaf = row(harness, 'string:guides')
    expect(
      leaf.element.children[1]?.querySelector('[data-ui-checkbox], [role="checkbox"], input'),
    ).not.toBeNull()
  })
})
