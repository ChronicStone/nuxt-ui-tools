import { config } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'

import { defineFormSchema } from '#ui-tools/form'

import { must } from '../../helpers/must'
import { mountForm } from './harness'

vi.mock('@nuxt/ui/components/Popover.vue', () => import('../stubs/nuxt-ui/reka-popover'))

/** The popover renders where Reka teleports it. */
config.global.stubs = { Teleport: false }

const schema = defineFormSchema({
  fields: [
    {
      key: 'password',
      label: 'Mot de passe',
      props: {
        requirements: [
          { key: 'length', label: '10 caractères', validate: (value) => value.length >= 10 },
        ],
        requirementsDisplay: 'popover',
      },
      type: 'password',
    },
  ],
  formKey: 'password-popover',
})

it('floats the password requirements by the field without making it a popover trigger', async () => {
  const harness = await mountForm({ schema })
  const input = harness.control('password')
  await input.trigger('focus')
  await vi.waitFor(() => must(document.querySelector('[role="dialog"]')))

  expect([
    input.attributes('aria-expanded'),
    input.attributes('aria-haspopup'),
    document.querySelector('[role="dialog"]')?.getAttribute('aria-label'),
  ]).toStrictEqual([undefined, undefined, 'Exigences du mot de passe'])
  harness.unmount()
})
