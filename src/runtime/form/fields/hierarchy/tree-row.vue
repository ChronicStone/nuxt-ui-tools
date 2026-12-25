<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'

import FormOptionLeading from '../../components/utils/form-option-leading.vue'
import type { ResolvedFormOption } from '../../utils/options'
import SelectionCheckbox from './selection-checkbox.vue'

/**
 * One row of a tree field, read like a file tree: the disclosure chevron first (an empty slot of
 * the same size on a leaf, so every label lines up), then the option's icon and its label. Nuxt UI
 * draws each nested list's guide 20px in, which is the middle of that first slot, so the guides
 * fall under the chevrons. Several choices keep their checkbox after the chevron; one choice has
 * no control: the row is the target, the chosen one is tinted and ends with a check.
 */
defineProps<{
  label: string
  /** `ui.tree.linkTrailingIcon` from the form theme: styles the disclosure chevron. */
  chevronClass?: string
  /** Nuxt UI's `link` slot function, given by the tree's `item-wrapper` slot. */
  link: (options: { class?: string; disabled?: boolean; selected?: boolean }) => string
  linkLabel: (options: { class?: string }) => string
  control: 'checkbox' | 'radio'
  controlClass?: string
  disabled: boolean
  expandable: boolean
  expanded: boolean
  indeterminate?: boolean
  loading: boolean
  option?: ResolvedFormOption
  selected: boolean
}>()

// Picking a row goes through the tree item's own select event (click, Enter and Space alike), so
// the row has no click handler of its own; the chevron and the checkbox stop theirs reaching it.
const emit = defineEmits<{ check: []; toggle: [] }>()
</script>

<template>
  <div
    :class="link({ selected, disabled, class: 'items-start' })"
    :data-selected="selected ? '' : undefined"
    data-form-tree-row
  >
    <button
      v-if="expandable"
      type="button"
      :aria-label="label"
      :aria-expanded="expanded ? 'true' : 'false'"
      data-form-tree-toggle
      class="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm text-dimmed hover:text-default focus-visible:outline-2 focus-visible:outline-primary"
      @click.stop="emit('toggle')"
    >
      <UIcon
        :name="loading ? 'i-lucide-loader-circle' : 'i-lucide-chevron-right'"
        aria-hidden="true"
        class="size-4 transition-transform duration-150 motion-reduce:transition-none"
        :class="[
          loading ? 'animate-spin' : '',
          expanded && !loading ? 'rotate-90' : '',
          chevronClass,
        ]"
      />
    </button>
    <span v-else class="size-5 shrink-0" aria-hidden="true" />
    <span v-if="control === 'checkbox'" class="flex h-5 shrink-0 items-center">
      <SelectionCheckbox
        :model-value="indeterminate ? 'indeterminate' : selected"
        :label="label"
        :disabled="disabled"
        :control-class="controlClass"
        @click.stop
        @update:model-value="emit('check')"
      />
    </span>
    <FormOptionLeading :option="option" icon-class="my-0.5 size-4 text-muted" />
    <!-- A long name wraps (French runs long, and a phone has no hover to read a cut one). -->
    <span
      :class="linkLabel({ class: 'min-w-0 leading-5 whitespace-normal [overflow-wrap:anywhere]' })"
    >
      {{ label }}
    </span>
    <UIcon
      v-if="control === 'radio' && selected"
      name="i-lucide-check"
      aria-hidden="true"
      class="ms-auto my-0.5 size-4 shrink-0 text-primary"
    />
  </div>
</template>
