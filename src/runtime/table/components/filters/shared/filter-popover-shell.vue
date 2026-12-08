<script setup lang="ts">
import UPopover from '@nuxt/ui/components/Popover.vue'
import { computed, ref } from 'vue'

import { resolveDataListPopoverContentClass } from '../../../utils'

const props = defineProps<{
  open: boolean
  embedded?: boolean
  contentClass?: string
  transitioning?: boolean
  /**
   * The built-in tag: a group of buttons that only positions the popover (each button opens it and says so
   * itself), not one trigger. A trigger of the consumer's own (`#trigger`) stays the popover's trigger.
   */
  anchored?: boolean
}>()
const root = ref<HTMLElement | null>(null)
const resolvedContentClass = computed(() =>
  resolveDataListPopoverContentClass('fit', props.contentClass),
)

const emit = defineEmits<{
  updateOpen: [value: boolean]
}>()

function focusContent(event: Event) {
  const scope = event.target instanceof HTMLElement ? event.target : null
  const dialog =
    scope?.closest<HTMLElement>('[role="dialog"]') ?? scope?.querySelector('[role="dialog"]')
  if (dialog instanceof HTMLElement) {
    event.preventDefault()
    dialog.focus({ preventScroll: true })
  }
}

// Closed by a click elsewhere: the focus goes where the person clicked, as with a trigger.
let interactedOutside = false

function markOutside() {
  interactedOutside = true
}

function openFocus(event: Event) {
  interactedOutside = false
  focusContent(event)
}

/** Without a trigger, the popover would give the focus back to nothing: back to the tag's first button. */
function returnFocus(event: Event) {
  if (!props.anchored) return
  event.preventDefault()
  if (interactedOutside) return
  root.value?.querySelector<HTMLElement>('button:not([disabled])')?.focus({ preventScroll: true })
}

function handleFocusOutside(event: Event) {
  if (props.transitioning) {
    event.preventDefault()
  }
}
</script>

<template>
  <div ref="root" class="contents">
    <template v-if="embedded">
      <slot name="content" />
    </template>
    <UPopover
      v-else
      :open="open"
      :content="{
        side: 'bottom',
        align: 'start',
        sideOffset: 8,
        onFocusOutside: handleFocusOutside,
        onOpenAutoFocus: openFocus,
        onCloseAutoFocus: returnFocus,
        onInteractOutside: markOutside,
      }"
      :ui="{ content: resolvedContentClass }"
      @update:open="emit('updateOpen', $event)"
    >
      <template v-if="!anchored" #default>
        <slot />
      </template>
      <template v-if="anchored" #anchor>
        <slot />
      </template>
      <template #content>
        <slot name="content" />
      </template>
    </UPopover>
  </div>
</template>
