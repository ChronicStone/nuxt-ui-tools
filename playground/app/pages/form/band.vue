<script setup lang="ts">
import { ref } from 'vue'

import { defineFormSchema, useFormApi } from '#ui-tools/form'
import type { FormBandClearOn, FormBandTone } from '#ui-tools/form'

const formApi = useFormApi()
const outcome = ref('')
const tones: readonly FormBandTone[] = ['error', 'warning', 'info', 'success', 'loading']

function schema(count: number) {
  return defineFormSchema({
    actions: [{ key: 'cancel' }, { key: 'submit', label: 'Add tests', loadingLabel: 'Adding…' }],
    fields: Array.from({ length: count }, (_, index) => ({
      key: `field${index}`,
      label: `Field ${index + 1}`,
      type: 'text' as const,
    })),
    header: { title: 'Add tests' },
  })
}

async function open(tone: FormBandTone, count: number, clearOn?: FormBandClearOn) {
  const result = await formApi.createForm(schema(count), {
    mode: 'modal',
    onSubmit: async ({ api }) => {
      await new Promise((resolve) => setTimeout(resolve, 1200))
      if (tone === 'error') {
        return {
          error: {
            clearOn,
            description: 'It has 2 left. Top this account up in VTest, or add fewer.',
            title: 'Not enough tests at Partner for testing',
          },
          success: false,
        }
      }
      if (tone === 'loading') api.setFormBand({ title: 'VTest is confirming…', tone })
      else api.setFormBand({ description: 'Nothing was lost.', title: `A ${tone} band`, tone })
      return { success: false }
    },
  })
  outcome.value = JSON.stringify(result.isCompleted)
}
</script>

<template>
  <div class="flex flex-wrap gap-2 p-6">
    <UButton v-for="tone in tones" :key="tone" :label="`${tone}, short`" @click="open(tone, 1)" />
    <UButton
      v-for="tone in tones"
      :key="`long-${tone}`"
      :label="`${tone}, long`"
      variant="outline"
      @click="open(tone, 14)"
    />
    <UButton
      label="error, clears only on Field 1"
      variant="subtle"
      @click="open('error', 3, ['field0'])"
    />
    <UButton
      label="error, stays until submit"
      variant="subtle"
      @click="open('error', 3, 'submit')"
    />
    <UButton label="error, never clears" variant="subtle" @click="open('error', 3, 'never')" />
    <p class="w-full text-sm">{{ outcome }}</p>
  </div>
</template>
