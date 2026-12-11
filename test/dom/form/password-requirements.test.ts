import { describe, expect, it } from 'vitest'

import { defineFormSchema } from '#ui-tools/form'

import { errorOf, mountForm } from './harness'

function passwordSchema(display?: 'inline' | 'popover' | 'none') {
  return defineFormSchema({
    fields: [
      {
        key: 'password',
        label: 'Mot de passe',
        props: {
          ...(display ? { requirementsDisplay: display } : {}),
          requirements: [
            { key: 'length', label: '10 caractères', validate: (value) => value.length >= 10 },
            { key: 'uppercase', label: 'Une majuscule', validate: (value) => /[A-Z]/u.test(value) },
          ],
        },
        required: true,
        type: 'password',
      },
    ],
    formKey: 'password-requirements',
  })
}

const schema = passwordSchema()

describe('password requirements', () => {
  it('lists the rules inline under the field, a check per rule, without a popover', async () => {
    const harness = await mountForm({ schema })
    const list = harness.wrapper.find('[data-form-password-requirements]')

    // Always there, in the field's own flow: nothing floats over the fields below.
    expect(list.exists()).toBeTruthy()
    expect(harness.wrapper.find('[data-form-password-progress]').exists()).toBeFalsy()
    expect(harness.field('password').element.contains(list.element)).toBeTruthy()
    expect(list.findAll('li').map((item) => item.text())).toStrictEqual([
      '10 caractères',
      'Une majuscule',
    ])
    expect(list.findAll('li').map((item) => item.attributes('data-passed'))).toStrictEqual([
      'false',
      'false',
    ])

    await harness.setInput('password', 'LongPassword')
    expect(
      harness.wrapper
        .find('[data-form-password-requirements]')
        .findAll('li')
        .map((item) => item.attributes('data-passed')),
    ).toStrictEqual(['true', 'true'])
    harness.unmount()
  })

  it('keeps the rules as validation only with requirementsDisplay none', async () => {
    const harness = await mountForm({ schema: passwordSchema('none') })

    expect(harness.wrapper.find('[data-form-password-requirements]').exists()).toBeFalsy()
    await harness.setInput('password', 'short')
    await harness.submit()
    expect(errorOf(harness, 'password')).toBe('10 caractères')
    harness.unmount()
  })

  it('floats the checklist with a progress bar only when requirementsDisplay is popover', async () => {
    const harness = await mountForm({ schema: passwordSchema('popover') })
    const input = harness.control('password')

    expect(harness.wrapper.find('[data-form-password-requirements]').exists()).toBeFalsy()
    await input.trigger('focus')
    await harness.flush()
    expect(harness.wrapper.find('[data-form-password-requirements]').text()).toContain('0/2')
    expect(harness.wrapper.find('[data-form-password-progress]').attributes('data-value')).toBe('0')
    expect(harness.wrapper.find('[data-form-password-progress]').attributes('data-max')).toBe('2')

    await harness.setInput('password', 'LongPassword')
    expect(harness.wrapper.find('[data-form-password-requirements]').text()).toContain('2/2')
    expect(harness.wrapper.find('[data-form-password-progress]').attributes('data-value')).toBe('2')

    await input.trigger('blur')
    await harness.flush()
    expect(harness.wrapper.find('[data-form-password-requirements]').exists()).toBeFalsy()
    harness.unmount()
  })

  it('uses the same requirements as validation rules', async () => {
    const harness = await mountForm({ schema })

    await harness.setInput('password', 'short')
    await harness.submit()
    expect(harness.submitted).toHaveLength(0)
    expect(errorOf(harness, 'password')).toBe('10 caractères')

    await harness.setInput('password', 'longpassword')
    await harness.submit()
    expect(harness.submitted).toHaveLength(0)
    expect(errorOf(harness, 'password')).toBe('Une majuscule')

    await harness.setInput('password', 'LongPassword')
    await harness.submit()
    expect(harness.submitted).toHaveLength(1)
    harness.unmount()
  })
})
