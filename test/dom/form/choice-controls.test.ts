import { afterEach, describe, expect, it, vi } from 'vitest'

import { defineFormPageSchema, defineFormPageSection, defineFormSchema } from '#ui-tools/form'
import type { FormControlSize } from '#ui-tools/form/types'

import { mountForm } from './harness'
import { mountPage, unmountPage } from './page-harness'

const BUYERS = [
  { label: 'Particulier', value: 'INDIVIDUAL' },
  { disabled: true, label: 'Revendeur', value: 'RESELLER' },
  { label: 'Organisation', value: 'ORGANISATION' },
]

describe('segmented field', () => {
  it('is a radio group whose arrow keys skip a disabled choice', async () => {
    const onSubmit = vi.fn<() => boolean>(() => true)
    const harness = await mountForm({
      input: { buyer: 'INDIVIDUAL' },
      onSubmit,
      schema: defineFormSchema({
        fields: [{ key: 'buyer', label: 'Acheteur', options: BUYERS, type: 'segmented' }],
      }),
    })

    const track = harness.field('buyer').find('[data-form-segmented]')
    expect(track.attributes('role')).toBe('radiogroup')
    expect(track.attributes('data-width')).toBe('fit')
    const items = track.findAll('[data-form-segmented-item]')
    expect(items.map((item) => item.attributes('aria-checked'))).toStrictEqual([
      'true',
      'false',
      'false',
    ])
    // One tab stop, on the chosen item.
    expect(items.map((item) => item.attributes('tabindex'))).toStrictEqual(['0', '-1', '-1'])
    expect(items[1]?.attributes('disabled')).toBeDefined()

    await track.trigger('keydown', { key: 'ArrowRight' })
    await harness.flush()
    expect(harness.form.state.get('buyer')).toBe('ORGANISATION')

    await items[0]?.trigger('click')
    await harness.flush()
    expect(harness.form.state.get('buyer')).toBe('INDIVIDUAL')
    await harness.submit()
    await harness.until(() => onSubmit.mock.calls.length === 1)
    expect(harness.output()).toStrictEqual({ buyer: 'INDIVIDUAL' })
    harness.unmount()
  })

  it('spreads its choices over the field with width fill', async () => {
    const harness = await mountForm({
      schema: defineFormSchema({
        actions: [],
        fields: [
          {
            key: 'buyer',
            options: BUYERS,
            props: { size: 'sm', width: 'fill' },
            type: 'segmented',
          },
        ],
      }),
    })
    const track = harness.field('buyer').find('[data-form-segmented]')
    expect(track.attributes('data-width')).toBe('fill')
    expect(track.attributes('data-size')).toBe('sm')
    expect(track.find('[data-form-segmented-item]').classes()).toEqual(
      expect.arrayContaining(['flex-1', 'basis-0']),
    )
    harness.unmount()
  })

  it('takes the form control size, so it is as tall as the inputs beside it', async () => {
    const harness = await mountForm({
      schema: defineFormSchema({
        actions: [],
        ui: { density: 'compact' },
        fields: [{ key: 'buyer', options: BUYERS, type: 'segmented' }],
      }),
    })
    const track = harness.field('buyer').find('[data-form-segmented]')
    expect(track.attributes('data-size')).toBe('sm')
    expect(track.classes()).toContain('h-7')
    expect(track.find('[data-form-segmented-item]').attributes('data-size')).toBe('sm')
    harness.unmount()
  })
})

const FAMILIES = [
  { label: 'Academic', value: 'academic' },
  { label: 'General', value: 'general' },
]

describe('chip choices', () => {
  const HEIGHTS: readonly (readonly [FormControlSize, string])[] = [
    ['xs', 'h-6'],
    ['sm', 'h-7'],
    ['md', 'h-8'],
    ['lg', 'h-9'],
    ['xl', 'h-10'],
  ]

  it('are as tall as an input of the form control size, in every size', async () => {
    for (const [size, height] of HEIGHTS) {
      // oxlint-disable-next-line no-await-in-loop -- one form per size, mounted one after the other
      const harness = await mountForm({
        input: { family: 'general', skills: ['general'] },
        schema: defineFormSchema({
          actions: [],
          ui: { control: { size } },
          fields: [
            { key: 'family', options: FAMILIES, props: { variant: 'chip' }, type: 'radio' },
            {
              key: 'skills',
              options: FAMILIES,
              props: { variant: 'chip' },
              type: 'checkbox-group',
            },
          ],
        }),
      })
      for (const key of ['family', 'skills']) {
        const group = harness.field(key).find('[data-form-choice-chips]')
        expect(group.attributes('data-size')).toBe(size)
        for (const chip of group.findAll('[data-form-choice-chip]')) {
          expect(chip.attributes('data-size')).toBe(size)
          expect(chip.classes()).toContain(height)
        }
      }
      harness.unmount()
    }
  })

  it('follow the compact density, and a field size wins over the form size', async () => {
    const harness = await mountForm({
      schema: defineFormSchema({
        actions: [],
        ui: { density: 'compact' },
        fields: [
          { key: 'family', options: FAMILIES, props: { variant: 'chip' }, type: 'radio' },
          {
            key: 'skills',
            options: FAMILIES,
            props: { size: 'lg', variant: 'chip' },
            type: 'checkbox-group',
          },
        ],
      }),
    })
    expect(harness.field('family').find('[data-form-choice-chip]').classes()).toContain('h-7')
    expect(harness.field('skills').find('[data-form-choice-chip]').classes()).toContain('h-9')
    harness.unmount()
  })
})

describe('segmented and chip groups for assistive technology', () => {
  afterEach(() => vi.restoreAllMocks())

  it('names the segmented group by its label and describes it by its help', async () => {
    const harness = await mountForm({
      input: { buyer: 'INDIVIDUAL' },
      schema: defineFormSchema({
        actions: [],
        fields: [
          {
            help: 'Le prix dépend de l’acheteur.',
            key: 'buyer',
            label: 'Acheteur',
            options: BUYERS,
            type: 'segmented',
          },
        ],
      }),
    })
    const track = harness.field('buyer').find('[data-form-segmented]')
    const labelId = track.attributes('aria-labelledby')
    expect(labelId).toBeTruthy()
    expect(harness.field('buyer').find(`[id="${labelId}"]`).text()).toBe('Acheteur')
    const describedBy = track.attributes('aria-describedby')
    expect(describedBy).toBeTruthy()
    expect(harness.field('buyer').find(`[id="${describedBy}"]`).text()).toContain('Le prix dépend')
    expect(track.attributes('aria-invalid')).toBe('false')
    harness.unmount()
  })

  it('names a chip group by its label', async () => {
    const harness = await mountForm({
      input: { family: 'general' },
      schema: defineFormSchema({
        actions: [],
        fields: [
          {
            key: 'family',
            label: 'Famille de test',
            options: [
              { label: 'Academic', value: 'academic' },
              { label: 'General', value: 'general' },
            ],
            props: { variant: 'chip' },
            type: 'radio',
          },
        ],
      }),
    })
    const group = harness.field('family').find('[data-form-choice-chips]')
    const labelId = group.attributes('aria-labelledby')
    expect(harness.field('family').find(`[id="${labelId}"]`).text()).toBe('Famille de test')
    harness.unmount()
  })

  it('swaps the left and right arrows right to left', async () => {
    const real = window.getComputedStyle.bind(window)
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
      const style = real(element)
      return new Proxy(style, {
        get: (target, key) => (key === 'direction' ? 'rtl' : Reflect.get(target, key)),
      })
    })
    const harness = await mountForm({
      input: { buyer: 'INDIVIDUAL', family: 'academic' },
      schema: defineFormSchema({
        actions: [],
        fields: [
          { key: 'buyer', options: BUYERS, type: 'segmented' },
          {
            key: 'family',
            options: [
              { label: 'Academic', value: 'academic' },
              { label: 'General', value: 'general' },
            ],
            props: { variant: 'chip' },
            type: 'radio',
          },
        ],
      }),
    })
    // Right to left, the next choice sits on the left.
    await harness
      .field('buyer')
      .find('[data-form-segmented]')
      .trigger('keydown', { key: 'ArrowLeft' })
    await harness.flush()
    expect(harness.form.state.get('buyer')).toBe('ORGANISATION')
    await harness
      .field('family')
      .find('[data-form-choice-chips]')
      .trigger('keydown', { key: 'ArrowLeft' })
    await harness.flush()
    expect(harness.form.state.get('family')).toBe('general')
    harness.unmount()
  })
})

describe('chip variant', () => {
  it('draws radio options as chips, the tone as a square mark', async () => {
    const harness = await mountForm({
      input: { family: 'general' },
      schema: defineFormSchema({
        actions: [],
        fields: [
          {
            key: 'family',
            label: 'Famille',
            options: [
              { label: 'Academic', tone: 'info', value: 'academic' },
              { label: 'General', tone: 'success', value: 'general' },
            ],
            props: { variant: 'chip' },
            type: 'radio',
          },
        ],
      }),
    })

    const group = harness.field('family').find('[data-form-choice-chips]')
    expect(group.attributes('role')).toBe('radiogroup')
    const chips = group.findAll('[data-form-choice-chip]')
    expect(chips.map((chip) => chip.attributes('data-state'))).toStrictEqual([
      'unchecked',
      'checked',
    ])
    expect(chips[0]?.find('[data-form-choice-chip-mark]').exists()).toBeTruthy()
    expect(chips[0]?.classes()).toContain('nut-display-tone-info')

    await chips[0]?.trigger('click')
    await harness.flush()
    expect(harness.form.state.get('family')).toBe('academic')
    await group.trigger('keydown', { key: 'ArrowRight' })
    await harness.flush()
    expect(harness.form.state.get('family')).toBe('general')
    harness.unmount()
  })

  it('toggles checkbox chips in the order of the options, a chosen chip checked', async () => {
    const harness = await mountForm({
      input: { skills: ['writing'] },
      schema: defineFormSchema({
        actions: [],
        fields: [
          {
            key: 'skills',
            options: [
              { label: 'Listening', value: 'listening' },
              { label: 'Writing', value: 'writing' },
            ],
            props: { variant: 'chip' },
            type: 'checkbox-group',
          },
        ],
      }),
    })

    const group = harness.field('skills').find('[data-form-choice-chips]')
    expect(group.attributes('role')).toBe('group')
    const chips = group.findAll('[data-form-choice-chip]')
    expect(chips[1]?.find('[data-form-choice-chip-check]').exists()).toBeTruthy()
    expect(chips[0]?.find('[data-form-choice-chip-check]').exists()).toBeFalsy()

    await chips[0]?.trigger('click')
    await harness.flush()
    expect(harness.form.state.get('skills')).toStrictEqual(['listening', 'writing'])
    await chips[1]?.trigger('click')
    await harness.flush()
    expect(harness.form.state.get('skills')).toStrictEqual(['listening'])
    harness.unmount()
  })
})

describe('tabs as a segmented switch', () => {
  afterEach(() => unmountPage())

  const languages = (placement: 'inline' | 'header') =>
    defineFormPageSchema({
      sections: [
        defineFormPageSection({
          fields: [
            {
              key: 'languages',
              props: { placement, variant: 'segmented' },
              tabs: ['fr', 'en'].map((language) => ({
                fields: [{ key: `name.${language}`, label: 'Nom', type: 'text' as const }],
                key: language,
                label: language.toUpperCase(),
              })),
              type: 'tabs',
            },
          ],
          key: 'presentation',
          label: 'Présentation',
        }),
      ],
    })

  it('sends the switch to the section header with placement header', async () => {
    const harness = await mountPage({ schema: languages('header') })

    // The test renderer stubs Teleport in place; the page draws it in the header outlet.
    const section = harness.section('presentation')
    expect(section.querySelector('header [data-form-page-section-outlet]')).not.toBeNull()
    const track = section.querySelector('[data-form-segmented]')
    expect(track?.getAttribute('role')).toBe('tablist')
    expect(track?.getAttribute('data-form-tabs-placement')).toBe('header')
    // Compact in a header: as tall as a small input.
    expect(track?.getAttribute('data-size')).toBe('sm')
    // At the end of the header row even when an app pins the actions beside the title.
    expect(
      section.querySelector('header [data-form-page-section-outlet]')?.parentElement?.className,
    ).toContain('has-[>[data-form-page-section-outlet]:not(:empty)]:ms-auto')
    expect(section.querySelector('[data-form-tab]')?.getAttribute('data-form-tab')).toBe('fr')

    // Each tab controls its panel, and the panel is named by its tab.
    const first = track?.querySelector('[data-form-segmented-item]')
    const panel = section.querySelector('[data-form-tab]')
    expect(panel?.getAttribute('role')).toBe('tabpanel')
    expect(first?.getAttribute('aria-controls')).toBe(panel?.id)
    expect(panel?.getAttribute('aria-labelledby')).toBe(first?.id)

    track?.querySelectorAll<HTMLElement>('[data-form-segmented-item]')[1]?.click()
    await harness.flush()
    expect(section.querySelector('[data-form-tab]')?.getAttribute('data-form-tab')).toBe('en')
  })

  it('keeps the switch above the fields with placement inline', async () => {
    const harness = await mountPage({ schema: languages('inline') })

    const track = harness.section('presentation').querySelector('[data-form-segmented]')
    expect(track?.getAttribute('data-form-tabs-placement')).toBe('inline')
  })
})
