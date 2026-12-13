<script setup lang="ts">
import { onMounted } from 'vue'

import { defineFormSchema, useFormApi } from '#ui-tools/form'

const formApi = useFormApi()
const route = useRoute()

/** Addresses a test centre gets its digest at, one of them mistyped. */
const recipients = [
  'direction@atelier-lumen.fr',
  'compta@atelier-lumen.fr',
  'jean.dupont@example.fr',
  'claire.roux@example.fr',
  'paul.girard@example',
  'marc.lefevre@example.fr',
  'sophie.bernard@example.fr',
  'lea.moreau@example.fr',
]

const schema = defineFormSchema({
  actions: [{ key: 'cancel' }, { key: 'submit', label: 'Save' }],
  fields: [
    { default: 'Atelier Lumen', key: 'name', label: 'Centre name', type: 'text' },
    {
      default: recipients,
      item: { format: 'email' },
      key: 'digestRecipients',
      label: 'Other addresses',
      // Full width like the app's digest field; `?narrow` puts it in one column of two.
      layout: { span: route.query.narrow === undefined ? 8 : 4 },
      placeholder: 'name@example.fr',
      props: { icon: 'i-lucide-mail', overflow: 'collapse' },
      type: 'tag',
    },
    {
      default: 'weekly',
      key: 'frequency',
      label: 'Frequency',
      options: [
        { label: 'Daily', value: 'daily' },
        { label: 'Weekly', value: 'weekly' },
        { label: 'Monthly', value: 'monthly' },
      ],
      type: 'select',
    },
  ],
  header: { title: 'Certificate digest' },
})

async function open() {
  await formApi.createForm(schema, {
    mode: 'modal',
    onSubmit: async () => ({ success: true }),
  })
}

onMounted(() => {
  if (route.query.open !== undefined) void open()
})
</script>

<template>
  <div class="flex flex-wrap gap-2 p-6">
    <UButton label="Open the digest settings" data-open-digest @click="open" />
  </div>
</template>
