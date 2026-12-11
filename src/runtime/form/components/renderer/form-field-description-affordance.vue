<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import UModal from '@nuxt/ui/components/Modal.vue'
import UTooltip from '@nuxt/ui/components/Tooltip.vue'
import { computed, ref } from 'vue'

import { useUiToolsLocale } from '../../../i18n/use-locale'
import { useFormUi } from '../../composables/use-form-ui'
import { mergeFormUiClass } from '../../utils/ui'

/**
 * What stands in for an inline description when a field's `description` has `display: 'tooltip'`
 * (a focusable ⓘ with the text in a tooltip) or `display: 'modal'` (a "more" button that opens it
 * in a dialog). It sits after the label text, in the shell's label or, for a control that draws
 * its own label (a switch, a checkbox), in that label.
 */
defineProps<{
  tooltip?: { text: string }
  modal?: { text: string; title?: string }
  /** Dialog title when the description sets none: the field label. */
  title?: string
}>()

const { t } = useUiToolsLocale()
const formUi = useFormUi()
const iconClass = computed(() =>
  mergeFormUiClass('size-3.5', formUi.ui.value.field?.ui?.descriptionIcon),
)
const open = ref<boolean>(false)

/** A click here belongs to the affordance: inside a control's `<label>` it must not toggle it. */
function keep(event: Event) {
  event.preventDefault()
  event.stopPropagation()
}
</script>

<template>
  <UTooltip v-if="tooltip" :text="tooltip.text">
    <UIcon
      name="i-lucide-info"
      :class="mergeFormUiClass('text-dimmed', iconClass)"
      tabindex="0"
      role="img"
      :aria-label="tooltip.text"
      data-form-description-tooltip=""
      @click="keep"
    />
  </UTooltip>
  <UModal
    v-if="modal"
    v-model:open="open"
    :title="modal.title ?? title"
    :ui="{ footer: 'justify-end' }"
  >
    <button
      type="button"
      class="inline-flex items-center gap-1 text-xs text-primary hover:underline"
      data-form-description-modal=""
      @click.stop
    >
      <UIcon name="i-lucide-info" :class="iconClass" aria-hidden="true" />
      {{ t('form.fields.description.more') }}
    </button>
    <template #body>
      <p class="text-sm text-default">{{ modal.text }}</p>
    </template>
    <template #footer>
      <UButton
        color="neutral"
        variant="outline"
        :label="t('form.fields.description.close')"
        @click="open = false"
      />
    </template>
  </UModal>
</template>
