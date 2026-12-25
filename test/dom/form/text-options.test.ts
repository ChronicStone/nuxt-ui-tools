import { afterEach, describe, expect, it, vi } from 'vitest'

import { defineFormSchema } from '#ui-tools/form'

import { mountForm } from './harness'
import type { FormHarness } from './harness'

const mounted: FormHarness[] = []

afterEach(() => {
  for (const form of mounted.splice(0)) form.unmount()
})

async function mount(options: Parameters<typeof mountForm>[0]) {
  const form = await mountForm(options)
  mounted.push(form)
  return form
}

function input(form: FormHarness, path: string) {
  const element = form.field(path).find('input').element
  if (!(element instanceof HTMLInputElement)) throw new Error(`no input in ${path}`)
  return element
}

async function type(form: FormHarness, path: string, text: string) {
  const element = input(form, path)
  element.value = text
  element.dispatchEvent(new Event('input', { bubbles: true }))
  await form.flush()
}

describe('text field with options', () => {
  it('keeps a plain input without options', async () => {
    const form = await mount({
      schema: defineFormSchema({ fields: [{ key: 'city', type: 'text' }] }),
    })

    expect(form.field('city').find('[data-ui="UInput"]').exists()).toBe(true)
    expect(form.field('city').find('[data-form-text-suggest]').exists()).toBe(false)
  })

  it('shows the description of each option unless the field draws its options itself', async () => {
    const description = (renderOption?: () => string) =>
      mount({
        schema: defineFormSchema({
          fields: [
            {
              key: 'city',
              options: [{ description: 'Rhône', label: 'Lyon', value: 'lyon' }],
              renderOption,
              type: 'text',
            },
          ],
        }),
      }).then(
        (form) =>
          (form.wrapper.findComponent({ name: 'UInputMenu' }).props('ui') as Record<string, string>)
            .itemDescription,
      )

    expect(await description()).not.toContain('hidden')
    expect(await description(() => 'Lyon')).toContain('hidden')
  })

  it('suggests its options while keeping any typed text', async () => {
    const form = await mount({
      schema: defineFormSchema({
        fields: [{ key: 'city', options: ['Lyon', 'Paris', 'Saint-Étienne'], type: 'text' }],
      }),
    })
    const menu = form.field('city').find('[data-form-text-suggest]')
    expect(menu.attributes('data-ui')).toBe('UInputMenu')

    await type(form, 'city', 'Grenoble')
    expect(form.output()).toEqual({ city: 'Grenoble' })

    input(form, 'city').dispatchEvent(new Event('focus'))
    await form.flush()
    await form.field('city').find('[data-ui-item="Paris"]').trigger('click')
    await form.flush()
    expect(form.output()).toEqual({ city: 'Paris' })
  })

  it('searches remote options with the typed text', async () => {
    const load = vi.fn(async ({ search }: { search: string }) => ({
      hasMore: false,
      options: [{ label: `${search} (Lyon)`, value: `${search}-lyon` }],
    }))
    const resolveSelected = vi.fn(async ({ values }: { values: readonly unknown[] }) =>
      values.map((value) => ({ label: String(value), value: String(value) })),
    )
    const form = await mount({
      schema: defineFormSchema({
        fields: [
          {
            key: 'company',
            options: {
              load,
              mode: 'remote',
              pagination: { size: 25, type: 'page' },
              resolveSelected,
              search: { debounce: 0 },
            },
            type: 'text',
          },
        ],
      }),
    })

    input(form, 'company').dispatchEvent(new Event('focus'))
    await type(form, 'company', 'lumen')
    await form.until(() => form.field('company').find('[data-ui-item="lumen-lyon"]').exists())

    expect(load).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'lumen' }))
    // The typed text is the value, not a chosen option: it is never listed as one.
    expect(
      form
        .field('company')
        .findAll('[data-ui-item]')
        .map((item) => item.attributes('data-ui-item')),
    ).toEqual(['lumen-lyon'])
    expect(resolveSelected).not.toHaveBeenCalled()
    expect(form.output()).toEqual({ company: 'lumen' })
  })
})
