<script setup lang="ts">
import UPopover from '@nuxt/ui/components/Popover.vue'
import { computed, ref } from 'vue'

import { resolveDataListPopoverContentClass } from '../../../utils'

const props = defineProps<{
  open: boolean
  embedded?: boolean
  contentClass?: string
  transitioning?: boolean
}>()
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

function handleFocusOutside(event: Event) {
  if (props.transitioning) {
    event.preventDefault()
  }
}

const root = ref<HTMLElement | null>(null)
let opener: Element | null = null
let leftOutside = false

function isInTrigger(target: EventTarget | null) {
  return target instanceof Element && root.value?.contains(target) === true
}

function rememberOpener(event: MouseEvent) {
  opener =
    event.target instanceof Element ? event.target.closest('button, a, input, [tabindex]') : null
  leftOutside = false
}

function handleInteractOutside(event: Event) {
  if (!event.defaultPrevented && !isInTrigger(event.target)) leftOutside = true
}

/**
 * Reka gives the focus back to the trigger element, but a filter tag is a group of buttons that takes
 * no focus itself: it goes back to the button that opened the editor, or to the first one once a new
 * value has redrawn the tag. After a press elsewhere, Reka leaves the focus where the person went.
 */
function returnFocus(event: Event) {
  if (leftOutside) return
  const target = isInTrigger(opener) ? opener : root.value?.querySelector('button')
  if (!(target instanceof HTMLElement)) return
  event.preventDefault()
  target.focus({ preventScroll: true })
}
</script>

<template>
  <div ref="root" class="contents" @click.capture="rememberOpener">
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
        onOpenAutoFocus: focusContent,
        onInteractOutside: handleInteractOutside,
        onCloseAutoFocus: returnFocus,
      }"
      :ui="{ content: resolvedContentClass }"
      @update:open="emit('updateOpen', $event)"
    >
      <slot />
      <template #content>
        <slot name="content" />
      </template>
    </UPopover>
  </div>
</template>
