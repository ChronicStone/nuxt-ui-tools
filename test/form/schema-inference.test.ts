import { queryOptions } from '@tanstack/vue-query'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { h } from 'vue'

import { defineFormField, defineFormFields, defineFormSchema, formFieldKinds } from '#ui-tools/form'
import type {
  ExtractFormContext,
  ExtractFormFields,
  FormField,
  FormHiddenField,
  FormOption,
  FormTextField,
} from '#ui-tools/form'

interface ExplicitContext {
  countries: readonly string[]
}

const explicitContext: ExplicitContext = { countries: ['FR', 'BE'] }
const dynamicFields: readonly FormField[] = [{ key: 'name', type: 'text' }]

const externallyTypedSchema = defineFormSchema({
  context: explicitContext,
  fields: dynamicFields,
})

const schema = defineFormSchema({
  context: {
    countries: () =>
      queryOptions({
        queryFn: async () => [
          { label: 'France', value: 'FR' },
          { label: 'Belgium', value: 'BE' },
        ],
        queryKey: ['countries'],
      }),
    preferredCurrency: 'EUR',
  },
  fields: [
    {
      key: 'name',
      label: 'Name',
      labelExtra: () => h('a', { href: '/help' }, 'Help'),
      type: 'text',
      validation: {
        required: true,
      },
    },
    {
      key: 'country',
      label: 'Country',
      options: ({ ctx }) => {
        expectTypeOf(ctx.countries.value).toEqualTypeOf<
          { label: string; value: string }[] | undefined
        >()
        expectTypeOf(ctx.preferredCurrency.value).toEqualTypeOf<'EUR'>()

        return ctx.countries.value ?? []
      },
      type: 'select',
    },
    {
      default: false,
      key: 'accepted',
      label: 'Accepted',
      type: 'checkbox',
    },
    {
      default: 'account_123',
      key: 'internalId',
      type: 'hidden',
    },
    {
      fields: [
        {
          key: 'erpId',
          label: 'ERP ID',
          type: 'text',
        },
      ],
      key: 'metadata',
      layout: {
        columns: 2,
        span: 'full',
      },
      type: 'object',
    },
  ],
  formKey: 'exassess.account',
})

type SchemaContext = ExtractFormContext<typeof schema>
type SchemaFields = ExtractFormFields<typeof schema>

describe('defineFormSchema inference', () => {
  it('infers form-scoped context resources for fields', () => {
    expectTypeOf<SchemaContext['countries']['value']>().toEqualTypeOf<
      { label: string; value: string }[] | undefined
    >()
    expectTypeOf<SchemaContext['preferredCurrency']['value']>().toEqualTypeOf<'EUR'>()
  })

  it('preserves authored field literals', () => {
    expectTypeOf<SchemaFields[number]['type']>().toMatchTypeOf<
      'text' | 'select' | 'checkbox' | 'hidden' | 'object'
    >()
  })

  it('accepts interface-backed context and dynamically assembled fields', () => {
    expectTypeOf<
      ExtractFormContext<typeof externallyTypedSchema>['countries']['value']
    >().toEqualTypeOf<readonly string[]>()
    expectTypeOf<ExtractFormFields<typeof externallyTypedSchema>>().toEqualTypeOf<
      readonly FormField[]
    >()
  })

  it('keeps helper inference for extracted fields', () => {
    const field = defineFormField({
      key: 'email',
      props: { inputType: 'email' },
      type: 'text',
    })

    const fields = defineFormFields([
      field,
      {
        key: 'status',
        options: [
          { label: 'Active', value: 'active' },
          { label: 'Inactive', value: 'inactive' },
        ],
        type: 'radio',
      },
    ])

    expectTypeOf<typeof field.type>().toEqualTypeOf<'text'>()
    expectTypeOf<(typeof fields)[number]['type']>().toMatchTypeOf<'text' | 'radio'>()
  })

  it('types tree and tree-select checking behavior', () => {
    const treeSchema = defineFormSchema({
      fields: [
        {
          key: 'permissions',
          options: [{ key: 'catalog', label: 'Catalog' }],
          props: {
            bubbleSelect: true,
            multiple: true,
            propagateSelect: true,
            selectionBehavior: 'toggle',
            selectionControl: 'checkbox',
          },
          type: 'tree',
        },
        {
          key: 'owner',
          options: [{ key: 'engineering', label: 'Engineering' }],
          props: { selectionBehavior: 'replace', selectionControl: 'radio' },
          type: 'tree-select',
        },
      ],
    })

    expectTypeOf<(typeof treeSchema.fields)[number]['type']>().toMatchTypeOf<
      'tree' | 'tree-select'
    >()
  })

  it('exposes the planned field-kind registry', () => {
    expect(formFieldKinds.map((kind) => kind.type)).toContain('text')
    expect(formFieldKinds.map((kind) => kind.type)).toContain('upload')
    expect(formFieldKinds.map((kind) => kind.type)).toStrictEqual(
      expect.arrayContaining([
        'datetime',
        'daterange',
        'monthrange',
        'datetimerange',
        'month',
        'year',
        'array-table',
        'tree-select',
        'cascader',
        'group',
        'tree',
        'matrix',
      ]),
    )
    expect(formFieldKinds.map((kind) => kind.type)).not.toContain('alpha-select')
  })
})

describe('form field property ownership', () => {
  it('keeps option properties on option fields', () => {
    defineFormSchema({
      fields: [
        {
          key: 'status',
          options: [{ label: 'Draft', value: 'draft' }] satisfies FormOption[],
          type: 'select',
        },
      ],
    })
  })

  it('rejects properties that do not belong to hidden and text fields', () => {
    const hiddenWithLabel = {
      key: 'secret',
      type: 'hidden',
      default: 'secret',
      // @ts-expect-error hidden fields do not render label chrome
      label: 'Secret',
    } satisfies FormHiddenField

    const textWithOptions = {
      key: 'name',
      type: 'text',
      // @ts-expect-error text fields hold no child fields
      fields: [],
    } satisfies FormTextField

    expectTypeOf(hiddenWithLabel.type).toEqualTypeOf<'hidden'>()
    expectTypeOf(textWithOptions.type).toEqualTypeOf<'text'>()
  })
})
