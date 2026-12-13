import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { defineFormSchema } from '#ui-tools/form'

import { mountForm } from './harness'
import type { FormHarness } from './harness'

/** The input being typed in: the open list's when a collapsed field is open. */
function input(form: FormHarness, path: string) {
  const panel = form.field(path).find('[data-form-tag-panel] input')
  const element = (panel.exists() ? panel : form.field(path).find('input')).element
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

/** Types into one input as a keyboard that names no key would: only the input event. */
async function typeInto(form: FormHarness, element: HTMLInputElement, text: string) {
  element.value = text
  element.dispatchEvent(new Event('input', { bubbles: true }))
  await form.flush()
}

function more(form: FormHarness) {
  return form.field('emails').find('[data-form-tag-more]')
}

function hidden(form: FormHarness) {
  return form.field('emails').findAll('[data-tag-hidden]').length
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

describe('collapsed tag field', () => {
  const resizeCallbacks: (() => void)[] = []
  const mounted: FormHarness[] = []
  let rowWidth = 360

  // happy-dom has no layout: the row, its tags and the +N probe get fixed widths.
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.matches('[data-ui="UInputTags"]') ? rowWidth : 0
    })
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const width = this.matches('[data-slot="item"]')
        ? 100
        : this.matches('[data-form-tag-more-probe]')
          ? 30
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
    // An open field keeps the focus and a document listener, so no form outlives its test.
    for (const form of mounted.splice(0)) form.unmount()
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

  async function mountCollapsed(options: Parameters<typeof mountForm>[0]) {
    const form = await mountForm(options)
    mounted.push(form)
    return form
  }

  it('keeps the tags that fit and counts the rest in +N', async () => {
    const form = await mountCollapsed({ input: { emails: emails.slice(0, 4) }, schema })

    // 360 holds two 100px tags beside +N and the 64px input.
    expect(more(form).text()).toBe('+2')
    expect(hidden(form)).toBe(2)
    expect(more(form).attributes('data-invalid')).toBeUndefined()
  })

  it('turns +N to the error tone when it hides an invalid value, and the message still names it', async () => {
    const form = await mountCollapsed({ input: { emails }, schema })

    expect(more(form).text()).toBe('+3')
    expect(more(form).attributes('data-invalid')).toBe('true')
    await form.submit()
    expect(form.field('emails').find('[data-ui-error]').text()).toBe(
      '« bad@ » : Adresse e-mail invalide',
    )
    // Submit focuses the field, which opens it; Escape folds it back.
    await press(form, 'emails', 'Escape')

    await form.field('emails').findAll('[data-ui-tag-remove]')[4]!.trigger('click')
    await form.flush()
    expect(more(form).text()).toBe('+2')
    expect(more(form).attributes('data-invalid')).toBeUndefined()
  })

  it('recounts when the field resizes', async () => {
    const form = await mountCollapsed({ input: { emails }, schema })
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

  it('opens every tag in the open list from +N, edits there, and folds back on Escape', async () => {
    const form = await mountCollapsed({ input: { emails }, schema })
    const root = () =>
      form.field('emails').find('[data-form-tag-overflow]').attributes('data-form-tag-overflow')
    const panel = () => form.field('emails').find('[data-form-tag-panel]')

    expect(root()).toBe('collapsed')
    expect(panel().exists()).toBe(false)
    await more(form).trigger('click')
    await form.flush()
    expect(root()).toBe('open')
    // The open list is the control a wrap field draws: every tag, none hidden, the input focused.
    expect(panel().findAll('[data-slot="item"]')).toHaveLength(5)
    expect(panel().findAll('[data-tag-hidden]')).toHaveLength(0)
    expect(panel().find('[data-form-tag-more]').exists()).toBe(false)
    expect(document.activeElement).toBe(input(form, 'emails'))

    await type(form, 'emails', 'e@x.fr')
    await press(form, 'emails', 'Enter')
    expect(form.output()).toEqual({ emails: [...emails, 'e@x.fr'] })
    await press(form, 'emails', 'Backspace')
    await press(form, 'emails', 'Backspace')
    expect(form.output()).toEqual({ emails: emails.slice(0, 4) })
    expect(root()).toBe('open')

    await press(form, 'emails', 'Escape')
    expect(root()).toBe('collapsed')
    expect(panel().exists()).toBe(false)
  })

  it('repeats the field message under the open list, which covers the one under the field', async () => {
    const form = await mountCollapsed({ input: { emails }, schema })

    await form.submit()
    await more(form).trigger('click')
    await form.flush()

    expect(form.field('emails').find('[data-form-tag-panel-error]').text()).toBe(
      '« bad@ » : Adresse e-mail invalide',
    )
    expect(form.field('emails').find('[data-form-tag-panel] [data-tag-invalid]').text()).toBe(
      'bad@',
    )
  })

  it('lets a disabled field show the tags it hides', async () => {
    const form = await mountCollapsed({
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
    expect(
      form.field('emails').find('[data-form-tag-overflow]').attributes('data-form-tag-overflow'),
    ).toBe('open')
    expect(input(form, 'emails').disabled).toBe(true)
  })

  it('keeps the wrap layout by default', async () => {
    const form = await mountCollapsed({ input: { emails }, schema: emailSchema })

    expect(form.field('emails').find('[data-form-tag-overflow]').exists()).toBe(false)
    expect(more(form).exists()).toBe(false)
  })
})

describe.each(['wrap', 'collapse'] as const)('tag field with options, %s', (overflow) => {
  const first = '95230248700014'
  const second = '32234464900015'
  const third = '44871236900018'
  const mounted: FormHarness[] = []

  afterEach(() => {
    for (const form of mounted.splice(0)) form.unmount()
  })

  async function mountSirets() {
    const form = await mountForm({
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
    mounted.push(form)
    return form
  }

  it('adds a tag per comma or semicolon key', async () => {
    const form = await mountSirets()

    await type(form, 'sirets', first)
    await press(form, 'sirets', ',')
    await type(form, 'sirets', second)
    await press(form, 'sirets', ';')

    expect(form.output()).toEqual({ sirets: [first, second] })
    expect(input(form, 'sirets').value).toBe('')
  })

  it('adds a tag per separator the typed text holds, keeping the text after the last one', async () => {
    const form = await mountSirets()

    await type(form, 'sirets', `${first}, ${second}; 448`)

    expect(form.output()).toEqual({ sirets: [first, second] })
    expect(input(form, 'sirets').value).toBe('448')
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
    input(form, 'sirets').value = `${first}, ${second}`
    const enter = await press(form, 'sirets', 'Enter')

    expect(enter.defaultPrevented).toBe(true)
    expect(form.output()).toEqual({ sirets: [first, second] })
    expect(input(form, 'sirets').value).toBe('')
  })

  it.runIf(overflow === 'collapse')(
    'splits text typed on the line while the open list is showing',
    async () => {
      const form = await mountSirets()
      const line = form.field('sirets').find('input').element
      if (!(line instanceof HTMLInputElement)) throw new Error('no line input')

      line.focus()
      await form.flush()
      expect(form.field('sirets').find('[data-form-tag-panel]').exists()).toBe(true)
      line.focus()
      await typeInto(form, line, `${first}, ${second};`)

      expect(form.output()).toEqual({ sirets: [first, second] })
      expect(line.value).toBe('')
    },
  )
})
