import { describe, expect, it } from 'vitest'

import { defineFormSchema } from '#ui-tools/form'

import { mountForm } from './harness'

describe('text parity props', () => {
  it('applies a pattern mask on input and can emit the raw value', async () => {
    const schema = defineFormSchema({
      actions: [],
      fields: [
        { key: 'vat', label: 'TVA', props: { mask: 'AA## ### ### ###' }, type: 'text' },
        {
          key: 'siren',
          label: 'SIREN',
          props: { mask: '### ### ###', maskOutput: 'raw' },
          type: 'text',
        },
      ],
    })
    const harness = await mountForm({ schema })

    await harness.setInput('vat', 'fr12345678901')
    expect(harness.form.state.get('vat')).toBe('FR12 345 678 901')

    await harness.setInput('siren', '123456789')
    expect(harness.form.state.get('siren')).toBe('123456789')
    const control = harness.control('siren').element
    expect(control instanceof HTMLInputElement ? control.value : null).toBe('123 456 789')
    harness.unmount()
  })

  it('stops masking when a dependency removes the mask', async () => {
    const schema = defineFormSchema({
      actions: [],
      fields: [
        { key: 'country', label: 'Country', type: 'text' },
        {
          dependencies: ['country'],
          key: 'registration',
          label: 'Registration',
          props: ({ deps }) => (deps.get('country') === 'FR' ? { mask: '### ### ###' } : {}),
          type: 'text',
        },
      ],
    })
    const harness = await mountForm({ input: { country: 'FR' }, schema })

    await harness.setInput('registration', '123456789')
    expect(harness.form.state.get('registration')).toBe('123 456 789')

    await harness.setInput('country', 'TN')
    await harness.setInput('registration', 'b0123456 rc-tunis')
    expect(harness.form.state.get('registration')).toBe('b0123456 rc-tunis')
    harness.unmount()
  })

  it('renders prefix, suffix, and a clear button that empties the value', async () => {
    const schema = defineFormSchema({
      actions: [],
      fields: [
        {
          key: 'rate',
          label: 'Taux',
          props: { clearable: true, prefix: '1 USD =', suffix: 'EUR' },
          type: 'text',
        },
      ],
    })
    const harness = await mountForm({ input: { rate: '0.92' }, schema })

    expect(harness.field('rate').find('[data-form-prefix]').text()).toBe('1 USD =')
    expect(harness.field('rate').find('[data-form-suffix]').text()).toBe('EUR')
    // The input pads to the affixes instead of one icon's width, so they never cover the value.
    const input = harness.field('rate').find('input').element as HTMLInputElement
    expect(input.className).toContain('ps-(--nut-form-prefix-width)')
    expect(input.className).toContain('pe-(--nut-form-suffix-width)')
    expect(input.style.getPropertyValue('--nut-form-prefix-width')).not.toBe('')
    expect(input.style.getPropertyValue('--nut-form-suffix-width')).not.toBe('')
    await harness.field('rate').find('[data-form-clear]').trigger('click')
    expect(harness.form.state.get('rate')).toBeNull()
    harness.unmount()
  })
})

describe('field chrome parity props', () => {
  it('lays labels out on the left with a fixed width and renders description variants', async () => {
    const schema = defineFormSchema({
      actions: [],
      fields: [
        {
          description: { display: 'tooltip', text: 'Identifiant Evoliz' },
          key: 'erpId',
          label: 'ERP ID',
          layout: { labelPosition: 'left', labelWidth: 160 },
          type: 'text',
        },
        {
          description: { display: 'modal', text: 'Long explanation', title: 'VTEST' },
          key: 'vtestId',
          label: 'VTEST ID',
          type: 'text',
        },
        { description: 'Plain description', key: 'name', label: 'Nom', type: 'text' },
      ],
    })
    const harness = await mountForm({ schema })

    const erp = harness.field('erpId')
    expect(erp.find('[data-ui="UFormField"]').attributes('data-orientation')).toBe('horizontal')
    expect(erp.find('[data-form-description-tooltip]').exists()).toBeTruthy()
    expect(harness.field('vtestId').find('[data-form-description-modal]').exists()).toBeTruthy()
    expect(harness.field('name').find('[data-form-field-description]').text()).toBe(
      'Plain description',
    )
    harness.unmount()
  })
})
