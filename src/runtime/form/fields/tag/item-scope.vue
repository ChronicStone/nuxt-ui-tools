<script setup lang="ts">
import { formFieldInjectionKey, inputIdInjectionKey } from '@nuxt/ui/composables/useFormField'
import { provide, ref } from 'vue'

// The item's field types the next value, not the tag field: an invalid tag turns its tag red, never
// the text being typed, and the tag field's input id stays on the field itself.
// oxlint-disable-next-line unicorn/no-useless-undefined -- shadows the tag field so the item's field stays detached
provide(formFieldInjectionKey, undefined)
provide(inputIdInjectionKey, ref<string | undefined>(undefined))
</script>

<template>
  <slot />
</template>
