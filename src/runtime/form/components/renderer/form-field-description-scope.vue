<script setup lang="ts">
import { formFieldInjectionKey } from '@nuxt/ui/composables/useFormField'
import { computed, inject, provide } from 'vue'

/**
 * The shell draws the description under the control instead of through Nuxt UI's own slot, so
 * Nuxt UI no longer knows there is one. This scope tells the control again: it re-provides the
 * field context with the description, so the control's `aria-describedby` names the text, and
 * hands the id Nuxt UI expects to the paragraph that draws it.
 */
const props = defineProps<{ description?: string }>()

const field = inject(formFieldInjectionKey, undefined)
if (field) {
  provide(
    formFieldInjectionKey,
    computed(() => ({ ...field.value, description: props.description })),
  )
}
const descriptionId = computed(() =>
  field?.value?.ariaId ? `${field.value.ariaId}-description` : undefined,
)
</script>

<template>
  <slot :description-id="descriptionId" />
</template>
