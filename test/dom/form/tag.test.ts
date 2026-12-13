import { describe, expect, it, vi } from 'vitest'

import { defineFormSchema } from '#ui-tools/form'

import { mountForm } from './harness'
import type { FormHarness } from './harness'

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

async function press(form: FormHarness, path: string, key: string) {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key })
  input(form, path).dispatchEvent(event)
  await form.flush()
  return event
}

async function paste(form: FormHarness, path: string, text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
  input(form, path).dispatchEvent(event)
  await form.flush()
  return event
}

function rows(form: FormHarness) {
  return form.wrapper.findAll('[data-form-tag-row]').map((row) => row.text())
}

const emailSchema = defineFormSchema({
  fields: [{ item: { format: 'email' }, key: 'emails', label: 'Recipients', type: 'tag' }],
})

describe('tag field', () => {
  it('adds a normalized tag on Enter, comma and semicolon, and drops duplicates', async () => {
    const form = await mountForm({ schema: emailSchema })

    await type(form, 'emails', ' Anne@Example.FR ')
    const enter = await press(form, 'emails', 'Enter')
    expect(enter.defaultPrevented).toBe(true)
    await type(form, 'emails', 'bob@x.fr')
    await press(form, 'emails', ',')
    await type(form, 'emails', 'ANNE@example.fr')
    await press(form, 'emails', ';')

    expect(form.output()).toEqual({ emails: ['anne@example.fr', 'bob@x.fr'] })
    expect(input(form, 'emails').value).toBe('')
  })

  it('turns a pasted list into tags and keeps a single pasted value as text', async () => {
    const form = await mountForm({ schema: emailSchema })

    const list = await paste(form, 'emails', 'a@x.fr; b@y.fr\nC@z.fr, a@x.fr')
    expect(list.defaultPrevented).toBe(true)
    const single = await paste(form, 'emails', 'd@w.fr')
    expect(single.defaultPrevented).toBe(false)

    expect(form.output()).toEqual({ emails: ['a@x.fr', 'b@y.fr', 'c@z.fr'] })
  })

  it('adds the typed text on Tab and on blur', async () => {
    const form = await mountForm({ schema: emailSchema })

    await type(form, 'emails', 'a@x.fr')
    const tab = await press(form, 'emails', 'Tab')
    expect(tab.defaultPrevented).toBe(true)
    const emptyTab = await press(form, 'emails', 'Tab')
    expect(emptyTab.defaultPrevented).toBe(false)
    await type(form, 'emails', 'b@y.fr')
    input(form, 'emails').dispatchEvent(new FocusEvent('blur'))
    await form.flush()

    expect(form.output()).toEqual({ emails: ['a@x.fr', 'b@y.fr'] })
  })

  it('removes the last tag on Backspace in an empty input, and keeps typed text otherwise', async () => {
    const form = await mountForm({ input: { emails: ['a@x.fr', 'b@y.fr'] }, schema: emailSchema })

    await type(form, 'emails', 'c')
    expect((await press(form, 'emails', 'Backspace')).defaultPrevented).toBe(false)
    await type(form, 'emails', '')
    await press(form, 'emails', 'Backspace')

    expect(form.output()).toEqual({ emails: ['a@x.fr'] })
  })

  it('marks each invalid tag and names the first one in the field message', async () => {
    const form = await mountForm({
      input: { emails: ['anne@example.fr', 'jean.dupont@', 'bad'] },
      onSubmit: vi.fn(() => true),
      schema: emailSchema,
    })

    const invalid = form.field('emails').findAll('[data-tag-invalid]')
    expect(invalid.map((tag) => tag.text())).toEqual(['jean.dupont@', 'bad'])
    expect(invalid[0]?.attributes('aria-label')).toBe('jean.dupont@, Adresse e-mail invalide')

    await form.submit()

    expect(form.submitted).toHaveLength(0)
    expect(form.field('emails').find('[data-ui-error]').text()).toBe(
      '2 valeurs invalides. « jean.dupont@ » : Adresse e-mail invalide',
    )
  })

  it('suggests static options and adds only listed values when custom values are refused', async () => {
    const form = await mountForm({
      schema: defineFormSchema({
        fields: [
          {
            key: 'topics',
            options: ['Billing', 'Certification', 'Data protection'],
            props: { allowCustom: false, max: 2 },
            type: 'tag',
          },
        ],
      }),
    })

    await type(form, 'topics', 'cert')
    expect(rows(form)).toEqual(['Certification'])
    await press(form, 'topics', 'Enter')
    await type(form, 'topics', 'unknown')
    expect(rows(form)).toEqual([])
    await press(form, 'topics', 'Enter')
    expect(input(form, 'topics').value).toBe('unknown')
    await type(form, 'topics', 'data protection')
    await press(form, 'topics', ',')

    expect(form.output()).toEqual({ topics: ['Certification', 'Data protection'] })
    expect(form.field('topics').find('[data-form-tag-count]').text()).toBe('2/2')
  })

  it('searches remote options, offers the typed value first when it is valid, and labels picked tags', async () => {
    const load = vi.fn(async ({ search }: { search: string }) => ({
      hasMore: false,
      options: [
        { label: 'Atelier Lumen', value: '81234567800015' },
        { label: 'Boréal Conseil', value: '52398761400031' },
      ].filter((option) => option.label.toLowerCase().includes(search.toLowerCase())),
    }))
    const form = await mountForm({
      schema: defineFormSchema({
        fields: [
          {
            item: {
              normalize: (raw: string) => raw.replace(/\s+/gu, '') || null,
              validate: (value: string) => /^\d{14}$/u.test(value) || 'A SIRET has 14 digits',
            },
            key: 'sirets',
            options: {
              load,
              mode: 'remote',
              pagination: { size: 25, type: 'page' },
              search: { debounce: 0 },
            },
            type: 'tag',
          },
        ],
      }),
    })

    await type(form, 'sirets', 'lumen')
    await form.until(() => rows(form).includes('Atelier Lumen'))
    expect(load).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'lumen' }))
    expect(rows(form)[0]).toBe('Atelier Lumen')
    await press(form, 'sirets', 'Enter')

    await type(form, 'sirets', '523 987 614 00099')
    await form.until(() => rows(form).length > 0 && load.mock.lastCall?.[0].search !== 'lumen')
    expect(rows(form)[0]).toBe('Ajouter « 52398761400099 »')
    await press(form, 'sirets', 'Enter')

    expect(form.output()).toEqual({ sirets: ['81234567800015', '52398761400099'] })
    const tags = form
      .field('sirets')
      .findAll('[data-ui-tag]')
      .map((tag) => tag.text())
    expect(tags).toEqual(['Atelier Lumen', '52398761400099'])
  })

  it('waits for suggestions on Enter rather than adding a search as an invalid tag', async () => {
    const form = await mountForm({
      schema: defineFormSchema({
        fields: [
          {
            item: {
              validate: (value: string) => /^\d{14}$/u.test(value) || 'A SIRET has 14 digits',
            },
            key: 'sirets',
            options: {
              // oxlint-disable-next-line promise/avoid-new -- a search that never answers
              load: () =>
                new Promise<{ hasMore: boolean; options: { label: string; value: string }[] }>(
                  () => {},
                ),
              mode: 'remote',
              pagination: { size: 25, type: 'page' },
              search: { debounce: 0 },
            },
            type: 'tag',
          },
        ],
      }),
    })

    await type(form, 'sirets', 'lumen')
    await press(form, 'sirets', 'Enter')

    expect(form.output()).toEqual({ sirets: [] })
    expect(input(form, 'sirets').value).toBe('lumen')
    expect(form.wrapper.find('[data-form-tag-state]').attributes('data-form-tag-state')).toBe(
      'searching',
    )
  })

  it('disables the input with the field', async () => {
    const form = await mountForm({
      input: { emails: ['a@x.fr'] },
      schema: defineFormSchema({
        fields: [{ disabled: () => true, item: { format: 'email' }, key: 'emails', type: 'tag' }],
      }),
    })

    expect(input(form, 'emails').disabled).toBe(true)
  })
})
