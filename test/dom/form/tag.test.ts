import { withMessage } from '@regle/rules'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { defineFormSchema } from '#ui-tools/form'

import { mountForm } from './harness'
import type { FormHarness } from './harness'

const mounted: FormHarness[] = []

afterEach(() => {
  // An open field keeps the focus, so no form outlives its test.
  for (const form of mounted.splice(0)) form.unmount()
})

async function mount(options: Parameters<typeof mountForm>[0]) {
  const form = await mountForm(options)
  mounted.push(form)
  return form
}

/** The input of the item's field: in the open list when a collapsed field is open. */
function itemInput(form: FormHarness, path: string) {
  const panel = form.field(path).find('[data-form-tag-panel] [data-form-tag-item] input')
  const element = (panel.exists() ? panel : form.field(path).find('[data-form-tag-item] input'))
    .element
  if (!(element instanceof HTMLInputElement)) throw new Error(`no item field in ${path}`)
  return element
}

function isAdding(form: FormHarness, path: string) {
  return form.field(path).find('[data-form-tag-item]').exists()
}

/** Presses « Add » on the field's own row. */
async function add(form: FormHarness, path: string) {
  await form.field(path).find('[data-form-tag-add]').trigger('click')
  await form.until(() => isAdding(form, path))
  await form.flush()
}

async function type(form: FormHarness, path: string, text: string) {
  const element = itemInput(form, path)
  element.value = text
  element.dispatchEvent(new Event('input', { bubbles: true }))
  await form.flush()
}

async function press(form: FormHarness, path: string, key: string) {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key })
  itemInput(form, path).dispatchEvent(event)
  await form.flush()
  return event
}

async function paste(form: FormHarness, path: string, text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
  itemInput(form, path).dispatchEvent(event)
  await form.flush()
  return event
}

/** The tags on the field's own row, as they read. */
function tags(form: FormHarness, path: string) {
  return form
    .field(path)
    .findAll('[data-form-tag-row]')[0]!
    .findAll('[data-form-tag]')
    .map((tag) => tag.text())
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve))
}

const emailSchema = defineFormSchema({
  fields: [
    {
      item: { format: 'email' },
      key: 'emails',
      label: 'Recipients',
      placeholder: 'name@company.fr',
      type: 'tag',
    },
  ],
})

describe('tag field', () => {
  it('shows its tags in a row and opens its item field from « Add »', async () => {
    const form = await mount({ input: { emails: ['a@x.fr', 'b@y.fr'] }, schema: emailSchema })

    expect(tags(form, 'emails')).toEqual(['a@x.fr', 'b@y.fr'])
    expect(form.field('emails').find('[data-form-tag-add]').text()).toBe('Ajouter')
    expect(isAdding(form, 'emails')).toBe(false)

    await add(form, 'emails')
    await form.until(() => document.activeElement === itemInput(form, 'emails'))
    expect(itemInput(form, 'emails').placeholder).toBe('name@company.fr')
    expect(form.field('emails').find('[data-form-tag-add]').exists()).toBe(false)
  })

  it('adds a normalized tag on Enter, comma and semicolon, drops duplicates, and stays open', async () => {
    const form = await mount({ schema: emailSchema })
    await add(form, 'emails')

    await type(form, 'emails', ' Anne@Example.FR ')
    const enter = await press(form, 'emails', 'Enter')
    expect(enter.defaultPrevented).toBe(true)
    await type(form, 'emails', 'bob@x.fr')
    await press(form, 'emails', ',')
    await type(form, 'emails', 'ANNE@example.fr')
    await press(form, 'emails', ';')

    expect(form.output()).toEqual({ emails: ['anne@example.fr', 'bob@x.fr'] })
    expect(itemInput(form, 'emails').value).toBe('')
    expect(isAdding(form, 'emails')).toBe(true)
  })

  it('adds a tag per separator the typed text holds, keeping the text after the last one', async () => {
    const form = await mount({ schema: emailSchema })
    await add(form, 'emails')

    await type(form, 'emails', 'a@x.fr, b@y.fr; c')

    expect(form.output()).toEqual({ emails: ['a@x.fr', 'b@y.fr'] })
    expect(itemInput(form, 'emails').value).toBe('c')
  })

  it('turns a pasted list into tags and keeps a single pasted value as text', async () => {
    const form = await mount({ schema: emailSchema })
    await add(form, 'emails')

    const list = await paste(form, 'emails', 'a@x.fr; b@y.fr\nC@z.fr, a@x.fr')
    expect(list.defaultPrevented).toBe(true)
    const single = await paste(form, 'emails', 'd@w.fr')
    expect(single.defaultPrevented).toBe(false)

    expect(form.output()).toEqual({ emails: ['a@x.fr', 'b@y.fr', 'c@z.fr'] })
  })

  it('closes on Escape without adding the typed text, and gives the focus back to « Add »', async () => {
    const form = await mount({ schema: emailSchema })
    await add(form, 'emails')

    await type(form, 'emails', 'a@x.fr')
    const escape = await press(form, 'emails', 'Escape')
    await form.flush()

    expect(escape.defaultPrevented).toBe(true)
    expect(isAdding(form, 'emails')).toBe(false)
    expect(form.output()).toEqual({ emails: [] })
    expect(document.activeElement).toBe(form.field('emails').find('[data-form-tag-add]').element)
  })

  it('adds the typed text and closes when the focus leaves the field', async () => {
    const form = await mount({ schema: emailSchema })
    await add(form, 'emails')

    await type(form, 'emails', 'a@x.fr')
    // happy-dom cannot read the `nut-form-field-owner:…` class the blur check looks for.
    const owned = vi
      .spyOn(document, 'getElementsByClassName')
      .mockReturnValue(document.createElement('div').children)
    const element = itemInput(form, 'emails')
    element.blur()
    element.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
    await nextFrame()
    await form.flush()

    expect(form.output()).toEqual({ emails: ['a@x.fr'] })
    expect(isAdding(form, 'emails')).toBe(false)
    owned.mockRestore()
  })

  it('removes the last tag on Backspace in an empty field, and a tag from its cross', async () => {
    const form = await mount({
      input: { emails: ['a@x.fr', 'b@y.fr', 'c@z.fr'] },
      schema: emailSchema,
    })
    await add(form, 'emails')

    await type(form, 'emails', 'd')
    expect((await press(form, 'emails', 'Backspace')).defaultPrevented).toBe(false)
    await type(form, 'emails', '')
    await press(form, 'emails', 'Backspace')
    expect(form.output()).toEqual({ emails: ['a@x.fr', 'b@y.fr'] })

    await form.field('emails').findAll('[data-form-tag-remove]')[0]!.trigger('click')
    await form.flush()
    expect(form.output()).toEqual({ emails: ['b@y.fr'] })
  })

  it('marks each invalid tag and names the first one in the field message', async () => {
    const form = await mount({
      input: { emails: ['anne@example.fr', 'jean.dupont@', 'bad'] },
      onSubmit: vi.fn(() => true),
      schema: emailSchema,
    })

    const invalid = form.field('emails').findAll('[data-tag-invalid]')
    expect(invalid.map((tag) => tag.text())).toEqual(['jean.dupont@', 'bad'])
    expect(invalid[0]?.attributes('aria-label')).toBe('jean.dupont@, Adresse e-mail invalide')
    expect(form.field('emails').findAll('[data-form-tag][data-invalid]')).toHaveLength(2)

    await form.submit()

    expect(form.submitted).toHaveLength(0)
    expect(form.field('emails').find('[data-ui-error]').text()).toBe(
      '2 valeurs invalides. « jean.dupont@ » : Adresse e-mail invalide',
    )
  })

  it('types the next value in the item field, checked by its validators and shown with its mask', async () => {
    const form = await mount({
      input: { sirets: ['81234567800015', '1234'] },
      schema: defineFormSchema({
        fields: [
          {
            item: {
              field: {
                placeholder: 'SIRET',
                props: { mask: '### ### ### #####', maskOutput: 'raw', mono: true },
                type: 'text',
                validators: {
                  siret: withMessage(
                    (value) => String(value ?? '').length === 14,
                    'Un SIRET a 14 chiffres',
                  ),
                },
              },
            },
            key: 'sirets',
            type: 'tag',
          },
        ],
      }),
    })

    expect(tags(form, 'sirets')).toEqual(['812 345 678 00015', '123 4'])
    expect(form.field('sirets').find('[data-tag-invalid]').attributes('aria-label')).toBe(
      '123 4, Un SIRET a 14 chiffres',
    )

    await add(form, 'sirets')
    expect(itemInput(form, 'sirets').placeholder).toBe('SIRET')
    await type(form, 'sirets', '52398761400031')
    await press(form, 'sirets', 'Enter')

    expect(form.output()).toEqual({ sirets: ['81234567800015', '1234', '52398761400031'] })
  })

  it('adds a suggestion of its text field at once, with its label, and opens the field again', async () => {
    const load = vi.fn(async ({ search }: { search: string }) => ({
      hasMore: false,
      options: [
        { label: 'Atelier Lumen', value: '81234567800015' },
        { label: 'Boréal Conseil', value: '52398761400031' },
      ].filter((option) => option.label.toLowerCase().includes(search.toLowerCase())),
    }))
    const form = await mount({
      schema: defineFormSchema({
        fields: [
          {
            item: {
              field: {
                options: {
                  load,
                  mode: 'remote',
                  pagination: { size: 25, type: 'page' },
                  search: { debounce: 0 },
                },
                type: 'text',
              },
            },
            key: 'sirets',
            type: 'tag',
          },
        ],
      }),
    })
    await add(form, 'sirets')

    await type(form, 'sirets', 'lumen')
    await form.until(() =>
      form.field('sirets').find('[data-form-tag-item] [data-ui-item="81234567800015"]').exists(),
    )
    expect(load).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'lumen' }))
    await form
      .field('sirets')
      .find('[data-form-tag-item] [data-ui-item="81234567800015"]')
      .trigger('click')
    await form.flush()

    expect(form.output()).toEqual({ sirets: ['81234567800015'] })
    expect(tags(form, 'sirets')).toEqual(['Atelier Lumen'])
    expect(isAdding(form, 'sirets')).toBe(true)
    expect(itemInput(form, 'sirets').value).toBe('')
  })

  it('names its adder with the field label', async () => {
    const form = await mount({
      schema: defineFormSchema({
        fields: [{ key: 'emails', label: 'Adresses', type: 'tag' }],
      }),
    })
    await add(form, 'emails')

    expect(itemInput(form, 'emails').getAttribute('aria-label')).toBe('Adresses')
  })

  it('searches the field own options from its adder, with the field dependencies', async () => {
    const load = vi.fn(
      async ({ deps, search }: { deps: { get: (key: string) => unknown }; search: string }) => ({
        hasMore: false,
        options: [{ label: `${String(deps.get('company'))} ${search}`, value: '81234567800015' }],
      }),
    )
    const form = await mount({
      input: { company: 'Lumen' },
      schema: defineFormSchema({
        fields: [
          { key: 'company', type: 'text' },
          {
            dependencies: ['company'],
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
    await add(form, 'sirets')

    await type(form, 'sirets', 'atelier')
    await form.until(() =>
      form.field('sirets').find('[data-form-tag-item] [data-ui-item="81234567800015"]').exists(),
    )

    expect(load).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'atelier' }))
    expect(
      form.field('sirets').find('[data-form-tag-item] [data-ui-item="81234567800015"]').text(),
    ).toContain('Lumen atelier')
  })

  it('adds only listed values when custom values are refused, up to max', async () => {
    const form = await mount({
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
    await add(form, 'topics')

    await type(form, 'topics', 'certification')
    await press(form, 'topics', 'Enter')
    await type(form, 'topics', 'unknown')
    await press(form, 'topics', 'Enter')
    expect(itemInput(form, 'topics').value).toBe('unknown')
    await type(form, 'topics', 'data protection')
    await press(form, 'topics', ',')

    expect(form.output()).toEqual({ topics: ['Certification', 'Data protection'] })
    expect(form.field('topics').find('[data-form-tag-count]').text()).toBe('2/2')
    expect(isAdding(form, 'topics')).toBe(false)
    expect(form.field('topics').find('[data-form-tag-add]').exists()).toBe(false)
  })

  it('shows no « Add » and no cross on a disabled field', async () => {
    const form = await mount({
      input: { emails: ['a@x.fr'] },
      schema: defineFormSchema({
        fields: [{ disabled: () => true, item: { format: 'email' }, key: 'emails', type: 'tag' }],
      }),
    })

    expect(tags(form, 'emails')).toEqual(['a@x.fr'])
    expect(form.field('emails').find('[data-form-tag-add]').exists()).toBe(false)
    expect(form.field('emails').find('[data-form-tag-remove]').exists()).toBe(false)
  })
})

describe('collapsed tag field', () => {
  const resizeCallbacks: (() => void)[] = []
  let rowWidth = 360

  // happy-dom has no layout: the row, its tags, « Add » and the +N probe get fixed widths.
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.matches('[data-form-tag-row]') ? rowWidth : 0
    })
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const width = this.matches('[data-form-tag]')
        ? 100
        : this.matches('[data-form-tag-more-probe]')
          ? 30
          : this.matches('[data-form-tag-add]')
            ? 64
            : 0
      return DOMRect.fromRect({ height: 24, width })
    })
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resizeCallbacks.push(callback)
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    rowWidth = 360
    resizeCallbacks.length = 0
  })

  const schema = defineFormSchema({
    fields: [
      {
        item: { format: 'email' },
        key: 'emails',
        props: { overflow: 'collapse' },
        type: 'tag',
      },
    ],
  })
  const emails = ['a@x.fr', 'b@x.fr', 'c@x.fr', 'd@x.fr', 'bad@']

  function more(form: FormHarness) {
    return form.field('emails').find('[data-form-tag-more]')
  }

  function hidden(form: FormHarness) {
    return form.field('emails').findAll('[data-form-tag][data-hidden]').length
  }

  function overflow(form: FormHarness) {
    return form
      .field('emails')
      .find('[data-form-tag-overflow]')
      .attributes('data-form-tag-overflow')
  }

  function panel(form: FormHarness) {
    return form.field('emails').find('[data-form-tag-panel]')
  }

  it('keeps the tags that fit and counts the rest in +N', async () => {
    const form = await mount({ input: { emails: emails.slice(0, 4) }, schema })

    // 360 holds two 100px tags beside +N and the 64px « Add ».
    expect(more(form).text()).toBe('+2')
    expect(hidden(form)).toBe(2)
    expect(more(form).attributes('data-invalid')).toBeUndefined()
  })

  it('turns +N to the error tone when it hides an invalid value, and the message still names it', async () => {
    const form = await mount({ input: { emails }, schema })

    expect(more(form).text()).toBe('+3')
    expect(more(form).attributes('data-invalid')).toBe('true')
    await form.submit()
    expect(form.field('emails').find('[data-ui-error]').text()).toBe(
      '« bad@ » : Adresse e-mail invalide',
    )
  })

  it('recounts when the field resizes', async () => {
    const form = await mount({ input: { emails }, schema })
    expect(more(form).text()).toBe('+3')

    rowWidth = 260
    for (const callback of resizeCallbacks) callback()
    await form.flush()
    expect(more(form).text()).toBe('+4')

    rowWidth = 700
    for (const callback of resizeCallbacks) callback()
    await form.flush()
    expect(more(form).exists()).toBe(false)
    expect(hidden(form)).toBe(0)
  })

  it('opens every tag with the item field from « Add », edits there, and folds back on Escape', async () => {
    const form = await mount({ input: { emails }, schema })

    expect(overflow(form)).toBe('collapsed')
    expect(panel(form).exists()).toBe(false)
    await add(form, 'emails')
    expect(overflow(form)).toBe('open')
    expect(panel(form).findAll('[data-form-tag]')).toHaveLength(5)
    expect(panel(form).findAll('[data-form-tag][data-hidden]')).toHaveLength(0)
    expect(panel(form).find('[data-form-tag-more]').exists()).toBe(false)
    await form.until(() => document.activeElement === itemInput(form, 'emails'))

    await type(form, 'emails', 'e@x.fr')
    await press(form, 'emails', 'Enter')
    expect(form.output()).toEqual({ emails: [...emails, 'e@x.fr'] })
    await press(form, 'emails', 'Backspace')
    await press(form, 'emails', 'Backspace')
    expect(form.output()).toEqual({ emails: emails.slice(0, 4) })
    expect(overflow(form)).toBe('open')

    await press(form, 'emails', 'Escape')
    expect(overflow(form)).toBe('collapsed')
    expect(panel(form).exists()).toBe(false)
  })

  it('opens from +N too, and repeats the field message under the open list', async () => {
    const form = await mount({ input: { emails }, schema })

    await form.submit()
    await more(form).trigger('click')
    await form.until(() => panel(form).exists())

    expect(form.field('emails').find('[data-form-tag-panel-error]').text()).toBe(
      '« bad@ » : Adresse e-mail invalide',
    )
    expect(panel(form).find('[data-tag-invalid]').text()).toBe('bad@')
  })

  it('lets a disabled field show the tags it hides, without an item field', async () => {
    const form = await mount({
      input: { emails },
      schema: defineFormSchema({
        fields: [
          {
            disabled: () => true,
            item: { format: 'email' },
            key: 'emails',
            props: { overflow: 'collapse' },
            type: 'tag',
          },
        ],
      }),
    })

    await more(form).trigger('click')
    await form.flush()
    expect(overflow(form)).toBe('open')
    expect(panel(form).findAll('[data-form-tag]')).toHaveLength(5)
    expect(isAdding(form, 'emails')).toBe(false)
  })

  it('keeps the wrap layout by default', async () => {
    const form = await mount({ input: { emails }, schema: emailSchema })

    expect(form.field('emails').find('[data-form-tag-overflow]').exists()).toBe(false)
    expect(more(form).exists()).toBe(false)
  })
})

describe.each(['wrap', 'collapse'] as const)('tag field with options, %s', (overflow) => {
  const first = '95230248700014'
  const second = '32234464900015'
  const third = '44871236900018'

  async function mountSirets() {
    const form = await mount({
      schema: defineFormSchema({
        fields: [
          {
            item: {
              normalize: (raw: string) => raw.replace(/[\s.-]+/gu, '') || null,
              validate: (value: string) => /^\d{14}$/u.test(value) || 'A SIRET has 14 digits',
            },
            key: 'sirets',
            options: {
              load: async () => ({ hasMore: false, options: [] }),
              mode: 'remote',
              pagination: { size: 25, type: 'page' },
              search: { debounce: 0 },
            },
            props: { allowCustom: true, overflow },
            type: 'tag',
          },
        ],
      }),
    })
    await add(form, 'sirets')
    return form
  }

  it('adds a tag per comma or semicolon key', async () => {
    const form = await mountSirets()

    await type(form, 'sirets', first)
    await press(form, 'sirets', ',')
    await type(form, 'sirets', second)
    await press(form, 'sirets', ';')

    expect(form.output()).toEqual({ sirets: [first, second] })
    expect(itemInput(form, 'sirets').value).toBe('')
  })

  it('adds a tag per separator the typed text holds, keeping the text after the last one', async () => {
    const form = await mountSirets()

    await type(form, 'sirets', `${first}, ${second}; 448`)

    expect(form.output()).toEqual({ sirets: [first, second] })
    expect(itemInput(form, 'sirets').value).toBe('448')
  })

  it('turns a pasted list into tags', async () => {
    const form = await mountSirets()

    const event = await paste(form, 'sirets', `${first}\n${second}; ${third}`)

    expect(event.defaultPrevented).toBe(true)
    expect(form.output()).toEqual({ sirets: [first, second, third] })
  })

  it('adds every value of a list on Enter, never the list as one tag', async () => {
    const form = await mountSirets()

    // Text set without an input event, as an autofill does.
    itemInput(form, 'sirets').value = `${first}, ${second}`
    const enter = await press(form, 'sirets', 'Enter')

    expect(enter.defaultPrevented).toBe(true)
    expect(form.output()).toEqual({ sirets: [first, second] })
    expect(itemInput(form, 'sirets').value).toBe('')
  })
})
