import { PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { defineComponent, h } from 'vue'
import type { PropType } from 'vue'

/**
 * `UPopover` on the real Reka popover, wired as Nuxt UI wires it: the default slot is the trigger, `#anchor`
 * only places the content. For what the plain stub cannot show: dismissal, focus, and ARIA.
 */
export default defineComponent({
  name: 'UPopover',
  props: {
    content: { default: () => ({}), type: Object as PropType<Record<string, unknown>> },
    open: { default: undefined, type: Boolean },
    ui: { default: undefined, type: Object as PropType<{ content?: string }> },
  },
  emits: ['update:open'],
  setup(props, { emit, slots }) {
    return () =>
      h(
        PopoverRoot,
        { 'onUpdate:open': (value: boolean) => emit('update:open', value), open: props.open },
        () => [
          slots.default && h(PopoverTrigger, { asChild: true }, slots.default),
          slots.anchor && h(PopoverAnchor, { asChild: true }, slots.anchor),
          h(PopoverPortal, () =>
            h(PopoverContent, { ...props.content, class: props.ui?.content }, slots.content),
          ),
        ],
      )
  },
})
