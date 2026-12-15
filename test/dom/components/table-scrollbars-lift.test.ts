import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'

import TableOverlayScrollbars from '#ui-tools/table/components/table/table-overlay-scrollbars.vue'
import { provideDataListOverlayInset } from '#ui-tools/table/composables/use-data-list-overlay-inset'

function wideTarget() {
  const target = document.createElement('div')
  for (const [key, value] of Object.entries({
    clientHeight: 400,
    clientWidth: 600,
    scrollHeight: 400,
    scrollWidth: 1800,
  })) {
    Object.defineProperty(target, key, { configurable: true, value })
  }
  document.body.append(target)
  return target
}

async function frames(count = 3) {
  for (let index = 0; index < count; index += 1) {
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
  }
  await nextTick()
}

describe('table overlay scrollbars and the selection bar', () => {
  it('lift the horizontal bar above a floating selection bar', async () => {
    const target = wideTarget()
    let inset: ReturnType<typeof provideDataListOverlayInset> | undefined
    const Host = defineComponent({
      setup() {
        inset = provideDataListOverlayInset()
        return () => h(TableOverlayScrollbars, { target })
      },
    })
    const wrapper = mount(Host, { attachTo: document.body })
    target.dispatchEvent(new Event('scroll'))
    await frames()
    const bar = () => wrapper.find('.nut-dl-sb--x').element as HTMLElement
    expect(bar().style.bottom).toBe('3px')

    inset!.bottom.value = 70
    await nextTick()
    expect(bar().style.bottom).toBe('73px')
    wrapper.unmount()
    target.remove()
  })
})
