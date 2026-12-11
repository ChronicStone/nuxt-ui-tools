import { afterEach, describe, expect, it } from 'vitest'

import { defineFormSchema } from '#ui-tools/form'
import type { FormField } from '#ui-tools/form/types'

import { mountForm } from './harness'
import type { FormHarness } from './harness'

const TEXT = 'Shown on the invoice footer'

function schema(type: 'checkbox' | 'switch', display: 'modal' | 'tooltip') {
  const field: FormField = {
    description: { display, text: TEXT },
    key: 'flag',
    label: 'Legal notice',
    type,
  }
  return defineFormSchema({ fields: [field] })
}

let harness: FormHarness | undefined

afterEach(() => {
  harness?.unmount()
  harness = undefined
  document.body.innerHTML = ''
})

describe.each(['switch', 'checkbox'] as const)(
  'a %s with a tooltip or modal description',
  (type) => {
    it('draws a focusable ⓘ right after the label text, and a click on it leaves the control alone', async () => {
      harness = await mountForm({ schema: schema(type, 'tooltip') })
      const field = harness.field('flag')
      const label = field.find('[data-ui-slot="label"]')
      const icon = field.find('[data-form-description-tooltip]')

      expect(icon.exists()).toBe(true)
      expect(label.element.contains(icon.element)).toBe(true)
      // After the label text, before nothing else of the label.
      expect(label.text()).toContain('Legal notice')
      expect(label.element.textContent?.indexOf('Legal notice')).toBe(0)
      expect(icon.attributes('tabindex')).toBe('0')
      expect(icon.attributes('role')).toBe('img')
      expect(icon.attributes('aria-label')).toBe(TEXT)
      // The text is not drawn inline.
      expect(field.text()).not.toContain(TEXT)

      // Inside the control's label a click would toggle it: the icon cancels it.
      const click = new MouseEvent('click', { bubbles: true, cancelable: true })
      icon.element.dispatchEvent(click)
      expect(click.defaultPrevented).toBe(true)
      await harness.flush()
      expect(harness.output().flag).not.toBe(true)
    })

    it('sizes the ⓘ from the field ui slot descriptionIcon', async () => {
      harness = await mountForm({
        schema: schema(type, 'tooltip'),
        ui: { field: { ui: { descriptionIcon: 'size-[13px]' } } },
      })
      const icon = harness.field('flag').find('[data-form-description-tooltip]')

      expect(icon.classes()).toContain('size-[13px]')
      expect(icon.classes()).not.toContain('size-3.5')
    })

    it('opens the text in a dialog with a more button that does not toggle the control', async () => {
      harness = await mountForm({ schema: schema(type, 'modal') })
      const field = harness.field('flag')
      const button = field.find('[data-form-description-modal]')

      expect(button.exists()).toBe(true)
      expect(field.find('[data-ui-slot="label"]').element.contains(button.element)).toBe(true)
      expect(field.text()).not.toContain(TEXT)

      // The dialog carries the description and, with no title of its own, the field label.
      expect(harness.wrapper.findComponent({ name: 'UModal' }).props('title')).toBe('Legal notice')

      await button.trigger('click')
      await harness.flush()
      expect(harness.output().flag).not.toBe(true)
    })

    it('leaves a field without a tooltip or modal description as it was', async () => {
      harness = await mountForm({
        schema: defineFormSchema({
          fields: [{ description: 'Inline copy', key: 'flag', label: 'Legal notice', type }],
        }),
      })

      expect(harness.wrapper.find('[data-form-description-tooltip]').exists()).toBe(false)
      expect(harness.wrapper.find('[data-form-description-modal]').exists()).toBe(false)
      expect(harness.field('flag').find('input').attributes('description')).toBe('Inline copy')
    })
  },
)
