import { afterEach, describe, expect, it, vi } from 'vitest'

import { defineFormPageSchema, defineFormPageSection, defineFormSchema } from '#ui-tools/form'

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
