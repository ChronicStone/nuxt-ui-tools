import { afterEach, describe, expect, it } from 'vitest'

import { useFormFocus } from '#ui-tools/form/composables/use-form-focus'

function field() {
  const wrapper = document.createElement('div')
  const trigger = document.createElement('button')
  trigger.type = 'button'
  trigger.disabled = true
  wrapper.append(trigger)
  document.body.append(wrapper)
  return { trigger, wrapper }
}

function settle(ms = 200) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('autofocus on a field that loads', () => {
  it('focuses a select once it is enabled', async () => {
    const focus = useFormFocus({ getErrors: () => [] })
    const { trigger, wrapper } = field()
    focus.registerField('partner', wrapper)

    await expect(focus.focusField('partner', { whenReady: true })).resolves.toBe(false)
    trigger.disabled = false
    await settle()

    expect(document.activeElement).toBe(trigger)
  })

  it('leaves focus alone when the user moved on before the field was ready', async () => {
    const focus = useFormFocus({ getErrors: () => [] })
    const { trigger, wrapper } = field()
    const other = document.createElement('input')
    document.body.append(other)
    focus.registerField('partner', wrapper)

    await focus.focusField('partner', { whenReady: true })
    other.focus()
    trigger.disabled = false
    await settle()

    expect(document.activeElement).toBe(other)
  })

  it('does not wait for a disabled field without whenReady', async () => {
    const focus = useFormFocus({ getErrors: () => [] })
    const { trigger, wrapper } = field()
    focus.registerField('partner', wrapper)

    await focus.focusField('partner')
    trigger.disabled = false
    await settle()

    expect(document.activeElement).not.toBe(trigger)
  })
})
