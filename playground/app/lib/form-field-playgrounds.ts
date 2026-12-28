import { h } from 'vue'

import type {
  FormControlSize,
  FormField,
  FormFieldType,
  FormObject,
  FormOptionRenderContext,
} from '#ui-tools/form'

export interface FormFieldPlaygroundDefinition {
  id: FormFieldType
  label: string
  description: string
  fields: readonly FormField[]
  groups?: readonly {
    label: string
    description?: string
    before: string
  }[]
  input?: FormObject
  notes?: readonly string[]
}

export const formControlSizes: readonly FormControlSize[] = ['xs', 'sm', 'md', 'lg', 'xl']

const planOptions = [
  { description: 'Simple workflows', label: 'Starter', value: 'starter' },
  { description: 'Team workflows', label: 'Scale', value: 'scale' },
  { description: 'Advanced governance', label: 'Enterprise', value: 'enterprise' },
] as const

const scaleOptions = [
  {
    label: 'CEFR',
    levels: ['Pre-A1', 'A1', 'A2.1', 'A2.2', 'B1.1', 'B1.2', 'B2.1', 'B2.2', 'C1.1', 'C1.2', 'C2'],
    value: 'cefr',
  },
  {
    label: 'CEFR, simplified',
    levels: ['Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
    value: 'cefr-simple',
  },
  {
    label: 'Young learners',
    levels: [
      'Pre-A1',
      'A1.1',
      'A1.2',
      'A1.3',
      'A2.1',
      'A2.2',
      'B1',
      'B1.1',
      'B1.2',
      'B2.1',
      'B2.2',
      'C1',
    ],
    value: 'young',
  },
] as const

/** A scale card: its name, a bar of its levels, then the first level, the count and the last. */
function renderScale({ item, selected }: FormOptionRenderContext<(typeof scaleOptions)[number]>) {
  const { levels } = item
  return h('span', { class: 'flex flex-col gap-2' }, [
    h('span', { class: 'font-semibold text-highlighted' }, item.label),
    h(
      'span',
      { class: 'flex h-1.5 gap-0.5' },
      levels.map((_, index) =>
        h('span', {
          class: ['flex-1 rounded-sm', selected ? 'bg-primary' : 'bg-accented'],
          style: selected
            ? { opacity: String(0.3 + (0.7 * index) / (levels.length - 1)) }
            : undefined,
        }),
      ),
    ),
    h('span', { class: 'flex justify-between text-xs text-muted' }, [
      h('span', levels[0]),
      h('span', `${levels.length} levels`),
      h('span', levels.at(-1)),
    ]),
  ])
}

const skillOptions = [
  { icon: 'i-lucide-headphones', label: 'Listening', tone: 'teal', value: 'listening' },
  { icon: 'i-lucide-book-open', label: 'Reading', tone: 'violet', value: 'reading' },
  { icon: 'i-lucide-pen-line', label: 'Writing', tone: 'warning', value: 'writing' },
  {
    description: 'Not on this scale',
    disabled: true,
    icon: 'i-lucide-mic',
    label: 'Speaking',
    tone: 'error',
    value: 'speaking',
  },
] as const

const roleOptions = [
  { description: 'Full workspace access', label: 'Owner', value: 'owner' },
  { description: 'Operational access', label: 'Manager', value: 'manager' },
  { description: 'Read and comment', label: 'Reviewer', value: 'reviewer' },
] as const

const accountTypeOptions = [
  {
    description: 'High schools and universities',
    group: 'Client organization',
    icon: 'i-lucide-school',
    label: 'School',
    value: 'school',
  },
  {
    description: 'Private employers and training bodies',
    group: 'Client organization',
    icon: 'i-lucide-building-2',
    label: 'Company',
    value: 'company',
  },
  {
    description: 'Local and regional authorities',
    group: 'Client organization',
    icon: 'i-lucide-landmark',
    label: 'Public authority',
    value: 'authority',
  },
  {
    description: 'Sells licenses to its own clients',
    group: 'Partner',
    icon: 'i-lucide-handshake',
    label: 'Reseller',
    value: 'reseller',
  },
  {
    description: 'Supplies several resellers',
    group: 'Partner',
    icon: 'i-lucide-truck',
    label: 'Distributor',
    value: 'distributor',
  },
  {
    description: 'Runs assessment sessions on site',
    group: 'Test center',
    icon: 'i-lucide-map-pin',
    label: 'Test center',
    value: 'testCenter',
  },
  {
    description: 'Full access to the platform',
    group: 'Internal account',
    icon: 'i-lucide-shield-check',
    label: 'Administrator',
    value: 'admin',
  },
  {
    description: 'Helps accounts, no billing access',
    group: 'Internal account',
    icon: 'i-lucide-life-buoy',
    label: 'Support',
    value: 'support',
  },
] as const

const hierarchyOptions = [
  {
    children: [
      { label: 'Frontend', value: 'frontend' },
      { label: 'Backend', value: 'backend' },
      { label: 'Platform', value: 'platform' },
    ],
    label: 'Engineering',
    value: 'engineering',
  },
  {
    children: [
      { label: 'Product management', value: 'pm' },
      { label: 'Product design', value: 'design' },
    ],
    label: 'Product',
    value: 'product',
  },
] as const

const required = { required: true } as const

function sleep(duration: number) {
  // oxlint-disable-next-line promise/avoid-new -- setTimeout has no promise-returning API
  return new Promise<void>((resolve) => {
    setTimeout(resolve, duration)
  })
}

async function loadRoleOptions() {
  await sleep(650)
  return roleOptions
}

/** Fictional companies the SIRET example searches, as an establishment directory would return them. */
const companyDirectory = [
  { label: 'Atelier Lumen', siret: '81234567800015', city: 'Lyon' },
  { label: 'Atelier Lumen', siret: '81234567800023', city: 'Grenoble' },
  { label: 'Boréal Conseil', siret: '52398761400031', city: 'Nantes' },
  { label: 'Cap Horizon Formation', siret: '44871236900018', city: 'Bordeaux' },
  { label: 'Delta Logistique', siret: '39012845600027', city: 'Lille' },
  { label: 'Éole Ingénierie', siret: '75120398400012', city: 'Toulouse' },
  { label: 'Forge & Fils', siret: '30487125900044', city: 'Rennes' },
  { label: 'Grand Large Éditions', siret: '88412093700016', city: 'Marseille' },
  { label: 'Hélios Énergie Services', siret: '90215478300021', city: 'Montpellier' },
  { label: 'Iris Santé Prévention', siret: '47809123600035', city: 'Strasbourg' },
] as const

function normalizeSiret(raw: string) {
  const digits = raw.replace(/[\s.-]+/gu, '')
  return digits || null
}

function foldPlaygroundText(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

/** Searches the directory by name, city or SIRET, slowly like a real API. */
async function searchCompanies({ search }: { search: string }) {
  await sleep(450)
  const term = foldPlaygroundText(search.replace(/\s+/gu, ' ').trim())
  const digits = search.replace(/\D+/gu, '')
  const options = companyDirectory
    .filter(
      (company) =>
        !term ||
        foldPlaygroundText(company.label).includes(term) ||
        foldPlaygroundText(company.city).includes(term) ||
        (digits.length > 2 && company.siret.includes(digits)),
    )
    .map((company) => ({
      description: `${company.siret.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/u, '$1 $2 $3 $4')}`,
      label: `${company.label} (${company.city})`,
      value: company.siret,
    }))
  return { hasMore: false, options }
}

/** Labels the SIRETs a field already holds, as a directory lookup by number would. */
async function resolveCompanies({ values }: { values: readonly (string | number | boolean)[] }) {
  await sleep(200)
  return (await searchCompanies({ search: '' })).options.filter((option) =>
    values.includes(option.value),
  )
}

const topicOptions = [
  'Accessibility',
  'Billing',
  'Certification',
  'Data protection',
  'Exam sessions',
  'Onboarding',
  'Partnerships',
  'Training',
] as const

export const formFieldPlaygrounds: readonly FormFieldPlaygroundDefinition[] = [
  {
    description: 'Text inputs, native input types, hints, validation, and disabled state.',
    fields: [
      {
        key: 'name',
        label: 'Name',
        placeholder: 'Ada Lovelace',
        type: 'text',
        validation: required,
      },
      {
        key: 'email',
        label: 'Email',
        placeholder: 'ada@example.com',
        props: { inputType: 'email' },
        type: 'text',
      },
      // Without a placeholder the control stays empty: the engine adds no generic prompt.
      { key: 'reference', label: 'Reference (no placeholder)', type: 'text' },
      {
        key: 'city',
        label: 'City (suggestions, free text kept)',
        options: ['Lyon', 'Marseille', 'Paris', 'Saint-Étienne', 'Toulouse'],
        placeholder: 'Any city',
        type: 'text',
      },
      {
        default: 'Read only',
        disabled: () => true,
        disabledReason: 'Managed by your administrator',
        key: 'disabled',
        label: 'Disabled, with a reason',
        type: 'text',
      },
    ],
    id: 'text',
    label: 'Text',
  },
  {
    description: 'Password visibility controls, validation, and sizing.',
    fields: [
      {
        key: 'password',
        label: 'Default reveal control',
        placeholder: 'Enter a password',
        type: 'password',
        validation: required,
      },
      {
        key: 'fixed',
        label: 'Reveal disabled',
        placeholder: 'Always masked',
        props: { visibilityToggle: false },
        type: 'password',
      },
      {
        default: 'secret-value',
        key: 'customReveal',
        label: 'Custom reveal affordance',
        props: {
          visibilityToggle: {
            hideIcon: 'i-lucide-eye-closed',
            hideLabel: 'Mask secret',
            showIcon: 'i-lucide-scan-eye',
            showLabel: 'Preview secret',
          },
        },
        type: 'password',
      },
      {
        key: 'requirements',
        label: 'Requirements in a popover',
        placeholder: 'Enter a password',
        props: {
          requirements: [
            { key: 'length', label: '12 characters', validate: (value) => value.length >= 12 },
            { key: 'digit', label: 'One digit', validate: (value) => /\d/u.test(value) },
          ],
          requirementsDisplay: 'popover',
        },
        type: 'password',
      },
      {
        default: 'secret-value',
        disabled: () => true,
        key: 'disabled',
        label: 'Disabled',
        type: 'password',
      },
    ],
    groups: [
      {
        before: 'password',
        description: 'Default reveal, disabled reveal, and authored reveal controls.',
        label: 'Visibility behavior',
      },
      {
        before: 'disabled',
        description: 'Disabled controls keep the same geometry and affordances.',
        label: 'States',
      },
    ],
    id: 'password',
    label: 'Password',
  },
  {
    description: 'Long-form input, placeholder behavior, validation, and disabled state.',
    fields: [
      {
        key: 'summary',
        label: 'Summary',
        placeholder: 'Describe the change…',
        type: 'textarea',
        validation: required,
      },
      {
        default: 'This content is locked.',
        disabled: () => true,
        key: 'disabled',
        label: 'Disabled',
        type: 'textarea',
      },
    ],
    id: 'textarea',
    label: 'Textarea',
  },
  {
    description: 'Numeric stepping, min/max constraints, defaults, and disabled state.',
    fields: [
      {
        default: 12,
        key: 'seats',
        label: 'Seats',
        props: { max: 100, min: 1, step: 1 },
        type: 'number',
      },
      {
        key: 'budget',
        label: 'Budget',
        placeholder: '5000',
        props: { min: 0, step: 250 },
        type: 'number',
      },
      { default: 42, disabled: () => true, key: 'disabled', label: 'Disabled', type: 'number' },
    ],
    id: 'number',
    label: 'Number',
  },
  {
    description: 'Searchable option input, multiple selection, creation, and clear behavior.',
    fields: [
      {
        key: 'role',
        label: 'Search + clear',
        options: roleOptions,
        props: { clearable: true },
        type: 'auto-complete',
      },
      {
        key: 'roles',
        label: 'Multiple values',
        options: roleOptions,
        props: { clearable: true, multiple: true },
        type: 'auto-complete',
      },
      {
        key: 'asyncRole',
        label: 'Async + refresh',
        options: { allowOptionsRefresh: true, source: loadRoleOptions },
        props: { clearable: true },
        type: 'auto-complete',
      },
      {
        key: 'createdRole',
        label: 'Search + create',
        options: {
          create: {
            handler: async ({ label }) => {
              await sleep(350)
              return { label, value: label.toLowerCase().replaceAll(/\s+/gu, '-') }
            },
            label: 'Create role',
          },
          source: roleOptions,
        },
        props: { clearable: true, createItem: 'always' },
        type: 'auto-complete',
      },
      {
        key: 'createdRoleButton',
        label: 'Dedicated create action',
        options: {
          create: {
            handler: async ({ label }) => {
              await sleep(500)
              return { label, value: label.toLowerCase().replaceAll(/\s+/gu, '-') }
            },
            label: 'Create role',
          },
          source: roleOptions,
        },
        props: { clearable: true, createItem: false },
        type: 'auto-complete',
      },
    ],
    groups: [
      {
        before: 'role',
        description: 'Single and multiple autocomplete behavior.',
        label: 'Selection modes',
      },
      {
        before: 'asyncRole',
        description: 'Promise-backed options expose loading and an explicit refresh action.',
        label: 'Async options',
      },
      {
        before: 'createdRole',
        description: 'Missing values can be authored from the search term.',
        label: 'Creation',
      },
    ],
    id: 'auto-complete',
    label: 'Autocomplete',
  },
  {
    description: 'Boolean checkbox alignment with labels, descriptions, and disabled state.',
    fields: [
      {
        description: 'Required before continuing.',
        key: 'terms',
        label: 'Accept the terms',
        type: 'checkbox',
        validation: required,
      },
      { default: true, key: 'marketing', label: 'Product updates', type: 'checkbox' },
      {
        default: true,
        disabled: () => true,
        key: 'disabled',
        label: 'Disabled option',
        type: 'checkbox',
      },
    ],
    id: 'checkbox',
    label: 'Checkbox',
  },
  {
    description: 'Boolean and custom-value switches with icons, loading, and disabled states.',
    fields: [
      {
        default: true,
        key: 'autosave',
        label: 'Autosave',
        props: { checkedIcon: 'i-lucide-check', uncheckedIcon: 'i-lucide-x' },
        type: 'switch',
      },
      { default: false, key: 'notifications', label: 'Notifications', type: 'switch' },
      { default: true, disabled: () => true, key: 'disabled', label: 'Disabled', type: 'switch' },
      {
        default: true,
        description: 'Overall level, at the top of the result',
        key: 'overall',
        label: 'Overall score',
        props: {
          icon: 'i-lucide-gauge',
          ui: {
            leadingIcon: 'text-info',
            root: 'w-full flex-row-reverse items-center justify-between gap-4 rounded-lg border border-default px-3.5 py-2.5',
            wrapper: 'ms-0 min-w-0',
          },
        },
        type: 'switch',
      },
    ],
    id: 'switch',
    label: 'Switch',
  },
  {
    description: 'Option-driven switch groups in vertical and horizontal layouts.',
    fields: [
      {
        default: ['owner'],
        key: 'alerts',
        label: 'Alerts',
        options: roleOptions,
        props: { orientation: 'vertical' },
        type: 'switch-group',
      },
      {
        key: 'compact',
        label: 'Horizontal',
        options: planOptions,
        props: { orientation: 'horizontal' },
        type: 'switch-group',
      },
    ],
    id: 'switch-group',
    label: 'Switch group',
  },
  {
    description: 'Single-choice radio options with labels, descriptions, and validation.',
    fields: [
      { key: 'plan', label: 'Plan', options: planOptions, type: 'radio', validation: required },
      {
        default: 'starter',
        disabled: () => true,
        key: 'disabled',
        label: 'Disabled',
        options: planOptions,
        type: 'radio',
      },
    ],
    id: 'radio',
    label: 'Radio',
  },
  {
    description: 'Card-style single selection with horizontal and vertical presentations.',
    fields: [
      {
        key: 'plan',
        label: 'Plan',
        options: planOptions,
        props: { orientation: 'horizontal' },
        type: 'radio-card',
        validation: required,
      },
      {
        default: 'scale',
        key: 'fallback',
        label: 'Vertical',
        options: planOptions,
        props: { orientation: 'vertical' },
        type: 'radio-card',
      },
      {
        default: 'team',
        key: 'compact',
        label: 'Compact',
        options: planOptions,
        props: { columns: '1 md:3', density: 'compact' },
        type: 'radio-card',
      },
      {
        key: 'accountType',
        label: 'Grouped and compact',
        options: accountTypeOptions,
        props: { columns: '1 md:2 xl:3', density: 'compact', indicator: 'corner' },
        type: 'radio-card',
        validation: required,
      },
      {
        default: 'cefr',
        key: 'scale',
        label: 'Custom content',
        options: scaleOptions,
        props: { columns: '1 md:3', indicator: 'hidden' },
        renderOption: renderScale,
        type: 'radio-card',
      },
    ],
    id: 'radio-card',
    label: 'Radio cards',
    notes: [
      'An option group puts its cards under a heading, in order of first appearance. A radio group allows one tab stop per heading.',
      'Options written inline group by their group property. Options a function, a promise or a query returns group only when their groupKey names the property that holds the heading.',
    ],
  },
  {
    description: 'Multi-choice option groups across list, card, and horizontal layouts.',
    fields: [
      {
        default: ['manager'],
        key: 'roles',
        label: 'Roles',
        options: roleOptions,
        props: { variant: 'list' },
        type: 'checkbox-group',
      },
      {
        key: 'plans',
        label: 'Card variant',
        options: planOptions,
        props: { orientation: 'horizontal', variant: 'card' },
        type: 'checkbox-group',
      },
    ],
    id: 'checkbox-group',
    label: 'Checkbox group',
  },
  {
    description: 'Card-style multi-selection with richer option copy.',
    fields: [
      {
        default: ['starter'],
        key: 'plans',
        label: 'Enabled plans',
        options: planOptions,
        props: { orientation: 'horizontal' },
        type: 'checkbox-card',
      },
      {
        default: ['school', 'reseller'],
        key: 'accountTypes',
        label: 'Grouped and compact',
        options: accountTypeOptions,
        props: { columns: '1 md:2 xl:3', density: 'compact' },
        type: 'checkbox-card',
      },
      {
        default: ['listening', 'reading'],
        key: 'skills',
        label: 'Toned',
        options: skillOptions,
        props: { columns: '2 md:4', icon: 'tile', indicator: 'corner' },
        type: 'checkbox-card',
      },
    ],
    id: 'checkbox-card',
    label: 'Checkbox cards',
  },
  {
    description: 'Searchable, clearable, and multi-select menu behavior.',
    fields: [
      {
        key: 'role',
        label: 'Searchable + clear',
        options: roleOptions,
        props: { clearable: true, searchable: true },
        type: 'select',
        validation: required,
      },
      {
        key: 'roles',
        label: 'Multiple selection',
        options: roleOptions,
        props: { clearable: true, multiple: true, searchable: true },
        type: 'select',
      },
      {
        key: 'asyncRole',
        label: 'Async source + refresh',
        options: { allowOptionsRefresh: true, source: loadRoleOptions },
        props: { clearable: true, searchable: true },
        type: 'select',
      },
      {
        key: 'createdRole',
        label: 'Search + create',
        options: {
          create: {
            handler: async ({ label }) => {
              await sleep(350)
              return { label, value: label.toLowerCase().replaceAll(/\s+/gu, '-') }
            },
            label: 'Create role',
          },
          source: roleOptions,
        },
        props: {
          clearable: true,
          createItem: { position: 'bottom', when: 'always' },
          searchable: true,
        },
        type: 'select',
      },
      {
        key: 'createdRoleButton',
        label: 'Dedicated create action',
        options: {
          create: {
            handler: async ({ label }) => {
              await sleep(500)
              return { label, value: label.toLowerCase().replaceAll(/\s+/gu, '-') }
            },
            label: 'Create role',
          },
          source: roleOptions,
        },
        props: { clearable: true, createItem: false, searchable: true },
        type: 'select',
      },
      {
        default: 'owner',
        disabled: () => true,
        key: 'disabled',
        label: 'Disabled',
        options: roleOptions,
        type: 'select',
      },
      { key: 'account', label: 'Account', options: roleOptions, type: 'select' },
      {
        dependencies: ['account'],
        disabled: ({ deps }) => !deps.get('account'),
        disabledReason: 'Choose an account first',
        key: 'center',
        label: 'Test center (disabled until an account is chosen)',
        options: roleOptions,
        type: 'select',
      },
    ],
    groups: [
      {
        before: 'role',
        description: 'Search, clear, validation, and multiple selection.',
        label: 'Core selection',
      },
      {
        before: 'asyncRole',
        description: 'Remote-like options with pending and refresh states.',
        label: 'Async & refresh',
      },
      {
        before: 'createdRole',
        description: 'Create and immediately select values that are not in the source.',
        label: 'Creation',
      },
      { before: 'disabled', label: 'States' },
    ],
    id: 'select',
    label: 'Select',
  },
  {
    description: 'Manual input, calendar popup placement, clearing, limits, and localization.',
    fields: [
      {
        key: 'launchDate',
        label: 'Manual + calendar',
        props: {
          calendar: { yearRange: [2020, 2035] },
          clearable: true,
          manualInput: { format: 'dd/MM/yyyy', placeholder: 'dd/mm/yyyy' },
        },
        type: 'date',
        validation: required,
      },
      {
        default: '2026-08-20',
        key: 'usDate',
        label: 'MM/DD manual format',
        props: {
          clearable: true,
          manualInput: { format: 'MM/dd/yyyy', placeholder: 'mm/dd/yyyy' },
        },
        type: 'date',
      },
      {
        key: 'minimalCalendar',
        label: 'Minimal calendar chrome',
        props: {
          calendar: { monthControls: false, yearControls: false },
          clearable: true,
          previewFormat: { dateStyle: 'medium' },
        },
        type: 'date',
      },
      {
        key: 'boundedDate',
        label: 'Bounded + Date output',
        props: { clearable: true, max: '2026-12-31', min: '2026-01-01', outputFormat: 'date' },
        type: 'date',
      },
    ],
    groups: [
      {
        before: 'launchDate',
        description: 'Typing keeps focus while the anchored calendar remains interactive.',
        label: 'Editable input',
      },
      {
        before: 'usDate',
        description: 'Manual parsing and preview formats are independently authored.',
        label: 'Formatting',
      },
      {
        before: 'minimalCalendar',
        description: 'Month/year controls can be hidden without changing date semantics.',
        label: 'Calendar chrome',
      },
      {
        before: 'boundedDate',
        description: 'Min/max limits and output representation stay schema-controlled.',
        label: 'Constraints & output',
      },
    ],
    id: 'date',
    label: 'Date',
  },
  {
    description: 'Date-time manual controls, popup behavior, and clearing.',
    fields: [
      {
        key: 'startsAt',
        label: 'Starts at',
        props: { clearable: true },
        type: 'datetime',
        validation: required,
      },
      {
        default: '2026-08-20T09:30',
        disabled: () => true,
        key: 'disabled',
        label: 'Disabled',
        type: 'datetime',
      },
    ],
    id: 'datetime',
    label: 'Date-time',
  },
  {
    description: 'Two-ended date range editing, clearing, and responsive layout.',
    fields: [
      { key: 'window', label: 'Date window', props: { clearable: true }, type: 'daterange' },
    ],
    id: 'daterange',
    label: 'Date range',
  },
  {
    description: 'Month-range editing with compact grouped controls.',
    fields: [
      { key: 'period', label: 'Reporting period', props: { clearable: true }, type: 'monthrange' },
    ],
    id: 'monthrange',
    label: 'Month range',
  },
  {
    description: 'Start/end date-time editing and grouped sizing behavior.',
    fields: [
      {
        key: 'window',
        label: 'Availability window',
        props: { clearable: true },
        type: 'datetimerange',
      },
    ],
    id: 'datetimerange',
    label: 'Date-time range',
  },
  {
    description: 'Month selection and clear behavior.',
    fields: [{ key: 'month', label: 'Billing month', props: { clearable: true }, type: 'month' }],
    id: 'month',
    label: 'Month',
  },
  {
    description: 'Bounded year input and clearing.',
    fields: [
      {
        key: 'year',
        label: 'Fiscal year',
        props: { clearable: true, max: 2035, min: 2020 },
        type: 'year',
      },
    ],
    id: 'year',
    label: 'Year',
  },
  {
    description: 'Time popup placement, minute stepping, bounds, and clear behavior.',
    fields: [
      {
        default: '09:30',
        key: 'reviewTime',
        label: 'Review time',
        props: { clearable: true, minuteStep: 15 },
        type: 'time',
      },
      {
        key: 'bounded',
        label: 'Business hours',
        props: { max: '18:00', min: '08:00', minuteStep: 30 },
        type: 'time',
      },
    ],
    id: 'time',
    label: 'Time',
  },
  {
    description: 'Country selector, dial code, number formatting, and clear behavior.',
    fields: [
      {
        key: 'phone',
        label: 'National display · international value',
        props: { clearable: true, defaultCountryCode: 'FR' },
        type: 'phone-number',
      },
      {
        key: 'restricted',
        label: 'FR / BE / CH only',
        props: { countryCodes: ['FR', 'BE', 'CH'], defaultCountryCode: 'FR', format: 'e164' },
        type: 'phone-number',
      },
      {
        key: 'raw',
        label: 'Raw typing · no validity icon',
        props: {
          clearable: true,
          defaultCountryCode: 'US',
          displayFormat: 'raw',
          validityIndicator: false,
        },
        type: 'phone-number',
      },
      {
        key: 'mobile',
        label: 'Mobile numbers only',
        props: { defaultCountryCode: 'FR', format: 'e164', numberType: ['MOBILE'] },
        type: 'phone-number',
      },
    ],
    groups: [
      {
        before: 'phone',
        description:
          'Valid input formats nationally in-place while the stored value keeps its authored format.',
        label: 'Display vs value',
      },
      {
        before: 'restricted',
        description: 'Country availability and output format are independent controls.',
        label: 'Country policy',
      },
      {
        before: 'raw',
        description: 'Live normalization and validity feedback can both be disabled.',
        label: 'Presentation behavior',
      },
      {
        before: 'mobile',
        description: 'Restrict accepted phone-number types without changing the input UI.',
        label: 'Number policy',
      },
    ],
    id: 'phone-number',
    label: 'Phone number',
  },
  {
    description: 'Stateful non-rendered data and submit omission behavior.',
    fields: [
      { default: 'draft_001', key: 'internalId', type: 'hidden' },
      { default: 'never-submit', key: 'omitted', submit: { omit: true }, type: 'hidden' },
      {
        default: 'Inspect live state below',
        key: 'visibleCompanion',
        label: 'Visible companion',
        type: 'text',
      },
    ],
    id: 'hidden',
    label: 'Hidden',
    notes: [
      'Hidden fields intentionally render no control; inspect the state/output panels to verify behavior.',
    ],
  },
  {
    description: 'Informational content inside the form grid.',
    fields: [
      {
        content: 'This information block should align cleanly with surrounding form content.',
        key: 'info',
        type: 'info',
      },
      {
        key: 'companion',
        label: 'Companion field',
        placeholder: 'Check vertical rhythm',
        type: 'text',
      },
    ],
    id: 'info',
    label: 'Info',
  },
  {
    description: 'Section separators with and without labels.',
    fields: [
      { key: 'before', label: 'Before divider', type: 'text' },
      { key: 'section', label: 'Section title', type: 'divider' },
      { key: 'after', label: 'After divider', type: 'text' },
      { key: 'plainDivider', type: 'divider' },
    ],
    id: 'divider',
    label: 'Divider',
  },
  {
    description: 'Bare child controls joined into one Nuxt UI field group.',
    fields: [
      {
        fields: [
          { default: '+33', key: 'prefix', label: 'Prefix', layout: { span: 2 }, type: 'text' },
          {
            key: 'number',
            label: 'Phone',
            layout: { span: 6 },
            placeholder: '6 12 34 56 78',
            type: 'text',
          },
        ],
        key: 'phoneParts',
        label: 'Weighted phone group',
        type: 'input-group',
      },
      {
        fields: [
          {
            default: 'EUR',
            key: 'currency',
            label: 'Currency',
            layout: { span: 2 },
            options: ['EUR', 'USD', 'GBP'],
            type: 'select',
          },
          {
            key: 'amount',
            label: 'Amount',
            layout: { span: 5 },
            placeholder: '2500',
            props: { min: 0, step: 10 },
            type: 'number',
          },
        ],
        key: 'money',
        label: 'Mixed controls',
        type: 'input-group',
      },
      {
        fields: [
          { key: 'username', label: 'Username', placeholder: 'ada', type: 'text' },
          { key: 'password', label: 'Password', placeholder: 'Secret', type: 'password' },
        ],
        key: 'verticalCredentials',
        label: 'Vertical group',
        props: { orientation: 'vertical' },
        type: 'input-group',
      },
    ],
    groups: [
      {
        before: 'phoneParts',
        description:
          'Child spans become actual FieldGroup flex weights instead of arbitrary equal widths.',
        label: 'Weighted layout',
      },
      {
        before: 'money',
        description:
          'Select, number, and other Nuxt UI controls join with native group radii and focus treatment.',
        label: 'Mixed controls',
      },
      {
        before: 'verticalCredentials',
        description: 'The same primitive supports vertical control stacks.',
        label: 'Orientation',
      },
    ],
    id: 'input-group',
    label: 'Input group',
  },
  {
    description: 'Nested state, card presentation, child grid, and validation.',
    fields: [
      {
        fields: [
          { key: 'firstName', label: 'First name', type: 'text', validation: required },
          { key: 'lastName', label: 'Last name', type: 'text', validation: required },
          { key: 'role', label: 'Role', options: roleOptions, type: 'select' },
        ],
        key: 'profile',
        label: 'Profile',
        layout: { variant: 'card' },
        type: 'object',
      },
    ],
    id: 'object',
    label: 'Object',
  },
  {
    description: 'Custom rendered content inside field layout and runtime state.',
    fields: [
      {
        default: 'custom-value',
        key: 'custom',
        label: 'Custom renderer',
        render: ({ api }) =>
          h('div', { class: 'rounded-md border border-default bg-muted/30 px-3 py-2 text-sm' }, [
            h('div', { class: 'font-medium text-highlighted' }, 'Custom field renderer'),
            h('div', { class: 'text-muted' }, `Current value: ${String(api.value.get() ?? '—')}`),
          ]),
        type: 'custom-component',
      },
    ],
    id: 'custom-component',
    label: 'Custom component',
  },
  {
    description: 'Single and multiple file selection with accept filters.',
    fields: [
      { key: 'avatar', label: 'Avatar', props: { accept: 'image/*' }, type: 'file' },
      {
        key: 'documents',
        label: 'Documents',
        props: { accept: '.pdf,.txt', multiple: true },
        type: 'file',
      },
    ],
    id: 'file',
    label: 'File',
  },
  {
    description:
      'Uploads on selection, per-file progress, cancel, retry, stored-file resolution, and deletion.',
    fields: [
      {
        default: { fileId: 'agreement-2026' },
        help: 'Stored value resolved into a name, size, and open action.',
        key: 'agreement',
        label: 'Stored file',
        output: 'object',
        props: { accept: 'application/pdf' },
        type: 'upload',
        upload: {
          handler: async ({ files, onProgress, signal }) => {
            for (const percent of [25, 50, 75, 100]) {
              // oxlint-disable-next-line no-await-in-loop -- simulated progress steps
              await sleep(150)
              if (signal.aborted) return null
              onProgress(percent)
            }
            return { fileId: files[0]?.name ?? 'upload' }
          },
          resolve: async () => {
            await sleep(350)
            return {
              name: 'Signed agreement 2026.pdf',
              size: 184_320,
              type: 'application/pdf',
              url: 'https://example.test/files/signed-agreement-2026.pdf',
            }
          },
        },
      },
      {
        key: 'document',
        label: 'Manual upload',
        output: 'url',
        props: { accept: '.pdf,.txt', autoUpload: false },
        type: 'upload',
        upload: {
          handler: async ({ files }) => {
            await sleep(450)
            return files[0]
              ? `https://example.test/uploads/${encodeURIComponent(files[0].name)}`
              : null
          },
        },
      },
      {
        key: 'images',
        label: 'Automatic multiple upload',
        output: 'object',
        props: { accept: 'image/*', max: 4, multiple: true },
        type: 'upload',
        upload: {
          handler: async ({ files }) => {
            await sleep(450)
            const file = files[0]
            return file
              ? {
                  name: file.name,
                  size: file.size,
                  type: file.type,
                  url: `https://example.test/uploads/${encodeURIComponent(file.name)}`,
                }
              : null
          },
        },
      },
      {
        key: 'receipt',
        label: 'Compact button',
        output: 'url',
        props: { accept: 'application/pdf', variant: 'button' },
        type: 'upload',
        upload: {
          handler: async ({ files }) => {
            await sleep(450)
            return `https://example.test/uploads/${encodeURIComponent(files[0]?.name ?? 'receipt')}`
          },
        },
      },
    ],
    id: 'upload',
    label: 'Upload',
  },
  {
    description: 'Repeated object cards, add/remove/move controls, labels, and nested validation.',
    fields: [
      {
        addItemLabel: 'Add contact',
        fields: [
          { key: 'name', label: 'Name', type: 'text', validation: required },
          { key: 'email', label: 'Email', props: { inputType: 'email' }, type: 'text' },
          { key: 'role', label: 'Role', options: roleOptions, type: 'select' },
        ],
        itemLabel: 'Contact',
        key: 'contacts',
        label: 'Contacts',
        props: { draggable: true },
        type: 'array-list',
      },
    ],
    id: 'array-list',
    input: { contacts: [{ email: 'ada@example.com', name: 'Ada Lovelace', role: 'owner' }] },
    label: 'Array list',
  },
  {
    description:
      'Compact repeated rows, semantic table layout, nested validation, and row actions; a wide table with the handle first, pinned columns, and a confirm only for filled rows.',
    fields: [
      {
        addItemLabel: 'Add row',
        fields: [
          { key: 'label', label: 'Label', type: 'text', validation: required },
          { default: 1, key: 'quantity', label: 'Quantity', props: { min: 1 }, type: 'number' },
          { default: true, key: 'active', label: 'Active', type: 'switch' },
        ],
        key: 'items',
        label: 'Line items',
        type: 'array-table',
      },
      {
        actions: {
          deleteItem: {
            confirm: ({ item }) => Boolean(item.label),
            icon: 'i-lucide-x',
          },
        },
        addItemLabel: 'Add row',
        confirmDelete: 'Remove this filled row?',
        fields: [
          { key: 'label', label: 'Label', layout: { width: 200 }, type: 'text' },
          { key: 'owner', label: 'Owner', layout: { width: 180 }, type: 'text' },
          { key: 'site', label: 'Site', layout: { width: 180 }, type: 'text' },
          { key: 'note', label: 'Note', layout: { width: 260 }, type: 'text' },
          { default: 1, key: 'quantity', label: 'Quantity', props: { min: 1 }, type: 'number' },
        ],
        key: 'rows',
        label: 'Pinned rows',
        props: { handle: 'start', minWidth: 1100, stickyStart: 2 },
        type: 'array-table',
      },
    ],
    id: 'array-table',
    input: {
      items: [{ active: true, label: 'Implementation', quantity: 2 }],
      rows: [
        { label: 'Implementation', owner: 'Ada', quantity: 2, site: 'Lyon' },
        { label: '', owner: '', quantity: 1, site: '' },
      ],
    },
    label: 'Array table',
  },
  {
    description: 'Repeated objects navigated as tabs with add/remove behavior.',
    fields: [
      {
        addItemLabel: 'Add milestone',
        fields: [
          { key: 'title', label: 'Title', type: 'text', validation: required },
          { key: 'date', label: 'Target date', props: { clearable: true }, type: 'date' },
        ],
        itemLabel: 'Milestone',
        key: 'milestones',
        label: 'Milestones',
        type: 'array-tabs',
      },
    ],
    id: 'array-tabs',
    input: {
      milestones: [
        { date: '2026-09-15', title: 'Beta' },
        { date: '2026-11-01', title: 'Launch' },
      ],
    },
    label: 'Array tabs',
  },
  {
    description: 'Repeated discriminated items with variant-specific child schemas.',
    fields: [
      {
        addItemLabel: 'Add method',
        key: 'methods',
        label: 'Contact methods',
        type: 'array-variant',
        variantKey: 'kind',
        variants: [
          {
            fields: [
              {
                key: 'address',
                label: 'Email address',
                props: { inputType: 'email' },
                type: 'text',
                validation: required,
              },
            ],
            key: 'email',
            label: 'Email',
          },
          {
            fields: [
              {
                key: 'number',
                label: 'Phone number',
                props: { defaultCountryCode: 'FR' },
                type: 'phone-number',
                validation: required,
              },
            ],
            key: 'phone',
            label: 'Phone',
          },
        ],
      },
    ],
    id: 'array-variant',
    input: { methods: [{ address: 'ada@example.com', kind: 'email' }] },
    label: 'Array variants',
  },
  {
    description:
      'Popover tree selection, path display, searching, multiple selection, and cascade behavior.',
    fields: [
      {
        key: 'team',
        label: 'Team',
        options: hierarchyOptions,
        props: { clearable: true, searchable: true, showPath: true },
        type: 'tree-select',
      },
      {
        key: 'teams',
        label: 'Multiple teams',
        options: hierarchyOptions,
        props: { cascade: true, multiple: true, searchable: true, selectionControl: 'checkbox' },
        type: 'tree-select',
      },
    ],
    id: 'tree-select',
    label: 'Tree select',
  },
  {
    description: 'Hierarchical cascader popup with path presentation and leaf-only selection.',
    fields: [
      {
        key: 'category',
        label: 'Category',
        options: hierarchyOptions,
        props: { clearable: true, leafOnly: true, searchable: true, separator: ' / ' },
        type: 'cascader',
      },
    ],
    id: 'cascader',
    label: 'Cascader',
  },
  {
    description:
      'Inline tree selection, checkbox/radio controls, propagation, and responsive layout.',
    fields: [
      {
        key: 'teams',
        label: 'Teams',
        options: hierarchyOptions,
        props: { cascade: true, multiple: true, selectionControl: 'checkbox' },
        type: 'tree',
      },
      {
        key: 'owner',
        label: 'Single owner group',
        options: hierarchyOptions,
        props: { selectionControl: 'radio' },
        type: 'tree',
      },
    ],
    id: 'tree',
    label: 'Tree',
  },
  {
    description: 'Bare grouped child controls with shared field-group sizing.',
    fields: [
      {
        fields: [
          { key: 'code', label: 'Code', placeholder: 'AG-001', type: 'text' },
          { key: 'region', label: 'Region', options: ['EU', 'US', 'APAC'], type: 'select' },
        ],
        key: 'identity',
        label: 'Identity',
        type: 'group',
      },
    ],
    id: 'group',
    label: 'Group',
  },
  {
    description: 'Semantic matrix table with row labels and nested controls.',
    fields: [
      {
        fields: [
          { default: false, key: 'enabled', label: 'Enabled', type: 'switch' },
          { key: 'scope', label: 'Scope', options: ['read', 'write', 'admin'], type: 'select' },
        ],
        key: 'permissions',
        label: 'Bordered permissions',
        props: { bordered: true, rowHeaderWidth: 180 },
        rows: [
          { key: 'catalog', label: 'Catalog' },
          { key: 'orders', label: 'Orders' },
          { key: 'users', label: 'Users' },
        ],
        type: 'matrix',
      },
      {
        fields: [
          { default: true, key: 'inApp', label: 'Bell', type: 'switch' },
          { default: false, key: 'email', label: 'Email', type: 'switch' },
        ],
        key: 'notificationMatrix',
        label: 'Sectioned matrix',
        props: {
          bordered: false,
          hoverable: false,
          minWidth: '30rem',
          rowHeaderLabel: 'Event',
          rowHeaderWidth: '16rem',
        },
        rows: [
          { label: 'Conversations', type: 'section' },
          { description: 'Threads you take part in', key: 'threads', label: 'New thread' },
          { description: 'Threads you follow', key: 'messages', label: 'New message' },
          {
            description: 'Sent to the account manager and administrators',
            label: 'Billing',
            type: 'section',
          },
          {
            description: 'As soon as the due date passes',
            key: 'overdue',
            label: 'Overdue invoice',
          },
          {
            description: '30 then 7 days before the deadline',
            key: 'renewal',
            label: 'Renewal to decide',
          },
        ],
        type: 'matrix',
      },
      {
        fields: [
          { default: false, key: 'required', label: 'Required', type: 'checkbox' },
          {
            default: 2,
            key: 'sla',
            label: 'SLA · days',
            props: { max: 30, min: 0 },
            type: 'number',
          },
        ],
        key: 'approvalMatrix',
        label: 'Compact striped matrix',
        props: {
          bordered: false,
          compact: true,
          hoverable: false,
          rowHeaderWidth: '10rem',
          striped: true,
        },
        rows: [
          { key: 'finance', label: 'Finance' },
          { key: 'legal', label: 'Legal' },
          { key: 'security', label: 'Security' },
        ],
        type: 'matrix',
      },
    ],
    groups: [
      {
        before: 'permissions',
        description: 'Semantic row headers stay left-aligned while data controls remain centered.',
        label: 'Bordered matrix',
      },
      {
        before: 'notificationMatrix',
        description:
          'Section entries open full-width row groups; row descriptions sit under the row label. Neither holds a value.',
        label: 'Sections and descriptions',
      },
      {
        before: 'approvalMatrix',
        description:
          'Borders, striping, hover behavior, compact density, and row-label width are authored props.',
        label: 'Presentation variants',
      },
    ],
    id: 'matrix',
    label: 'Matrix',
  },
  {
    description: 'Single and range sliders with tooltips, defaults, and disabled state.',
    fields: [
      {
        default: 65,
        key: 'confidence',
        label: 'Confidence',
        props: { max: 100, min: 0, step: 5, tooltip: true },
        type: 'slider',
      },
      {
        default: [25, 75],
        key: 'range',
        label: 'Range',
        props: { max: 100, min: 0, multiple: true, step: 5, tooltip: true },
        type: 'slider',
      },
    ],
    id: 'slider',
    label: 'Slider',
  },
  {
    description: 'Popover, inline, and swatch color editing modes.',
    fields: [
      {
        default: '#111827',
        key: 'accent',
        label: 'Input + popover · HEX',
        props: { clearable: true, display: 'popover', format: 'hex' },
        type: 'color-picker',
      },
      {
        default: 'rgb(124, 58, 237)',
        key: 'brand',
        label: 'Inline · RGB',
        props: { display: 'inline', format: 'rgb' },
        type: 'color-picker',
      },
      {
        default: 'hsl(199, 89%, 48%)',
        key: 'swatch',
        label: 'Swatch · HSL',
        props: { clearable: true, display: 'swatch', format: 'hsl' },
        type: 'color-picker',
      },
    ],
    groups: [
      {
        before: 'accent',
        description:
          'Popover focus stays in the text input and the panel aligns to its start edge.',
        label: 'Anchored input',
      },
      {
        before: 'brand',
        description: 'Use the picker directly when persistent color editing is appropriate.',
        label: 'Inline editor',
      },
      {
        before: 'swatch',
        description: 'A button-only trigger keeps the same format and size contract.',
        label: 'Compact swatch',
      },
    ],
    id: 'color-picker',
    label: 'Color picker',
  },
  {
    description: 'OTP pin sizing, mask behavior, and validation.',
    fields: [
      {
        key: 'otp',
        label: 'Verification code',
        placeholder: '•',
        props: { length: 6, otp: true },
        type: 'one-time-code',
        validation: required,
      },
      {
        key: 'masked',
        label: 'Masked PIN',
        placeholder: '•',
        props: { inputType: 'number', length: 4, mask: true },
        type: 'one-time-code',
      },
      {
        key: 'compact',
        label: 'Short code',
        placeholder: '0',
        props: { length: 4 },
        type: 'one-time-code',
      },
    ],
    groups: [
      {
        before: 'otp',
        description:
          'Single-character placeholders fit the pin cells and preserve native one-time-code semantics.',
        label: 'OTP',
      },
      {
        before: 'masked',
        description: 'Masking and numeric input behavior are independent authored props.',
        label: 'Masked numeric PIN',
      },
      {
        before: 'compact',
        description: 'Cell count and placeholder remain schema-controlled.',
        label: 'Length & placeholder',
      },
    ],
    id: 'one-time-code',
    label: 'One-time code',
  },
  {
    description:
      'Lists of typed values: Enter, comma, semicolon, Tab, blur and pasted lists make tags, each normalized, deduplicated and checked on its own, with optional suggestions.',
    fields: [
      {
        default: ['anne.martin@example.fr', 'jean.dupont@'],
        item: { format: 'email' },
        key: 'emails',
        label: 'Recipients',
        placeholder: 'name@company.fr',
        hint: 'Paste a list: one tag per comma, semicolon or line.',
        type: 'tag',
      },
      {
        item: {
          // The next value is typed in this field: a masked text field with a directory search.
          field: {
            options: {
              load: searchCompanies,
              mode: 'remote',
              pagination: { size: 25, type: 'page' },
            },
            placeholder: 'Company name, city or SIRET',
            props: { icon: 'i-lucide-search' },
            type: 'text',
          },
          normalize: normalizeSiret,
          validate: (value) => /^\d{14}$/u.test(value) || 'A SIRET has 14 digits',
        },
        key: 'associatedSirets',
        label: 'Associated establishments',
        hint: 'Search the directory, or type a 14-digit SIRET.',
        type: 'tag',
      },
      {
        default: ['Billing', 'Certification'],
        key: 'topics',
        label: 'Topics',
        options: [...topicOptions],
        placeholder: 'Pick a topic',
        props: { allowCustom: false, max: 4 },
        type: 'tag',
      },
      {
        default: [
          'direction@atelier-lumen.fr',
          'compta@atelier-lumen.fr',
          'anne.martin@example.fr',
          'jean.dupont@example.fr',
          'claire.roux@example.fr',
          'marc.lefevre@example.fr',
          'sophie.bernard@example.fr',
          'paul.girard@example',
          'lea.moreau@example.fr',
        ],
        item: { format: 'email' },
        key: 'digestRecipients',
        label: 'Digest recipients',
        type: 'tag',
      },
      {
        default: ['81234567800015', '52398761400031', '44871236900018', '39012845600027'],
        item: {
          normalize: normalizeSiret,
          validate: (value) => /^\d{14}$/u.test(value) || 'A SIRET has 14 digits',
        },
        key: 'otherSirets',
        label: 'Other SIRETs',
        options: {
          load: searchCompanies,
          mode: 'remote',
          pagination: { size: 25, type: 'page' },
          resolveSelected: resolveCompanies,
        },
        placeholder: 'Company name, city or SIRET',
        type: 'tag',
      },
      {
        default: ['priority', 'customer-facing', 'needs-review'],
        key: 'keywords',
        label: 'Keywords',
        type: 'tag',
      },
      {
        default: ['ops@example.fr', 'finance@example.fr'],
        disabled: () => true,
        item: { format: 'email' },
        key: 'locked',
        label: 'Disabled',
        type: 'tag',
      },
    ],
    groups: [
      {
        before: 'emails',
        description: 'Built-in e-mail format: trimmed, lowercased, checked. Invalid tags turn red.',
        label: 'Typed values',
      },
      {
        before: 'associatedSirets',
        description:
          'item.field types the next value: a text field with a directory search, its picks added at once with their label, custom SIRETs allowed.',
        label: 'Suggestions',
      },
      {
        before: 'digestRecipients',
        description: 'Long lists: the row wraps onto more lines, one invalid value red.',
        label: 'Long lists',
      },
      {
        before: 'keywords',
        description: 'Free tags and the disabled state.',
        label: 'Plain',
      },
    ],
    id: 'tag',
    label: 'Tags',
  },
  {
    description: 'Keyboard-accessible rating control, clear behavior, and custom scale.',
    fields: [
      {
        default: 3,
        key: 'quality',
        label: 'Quality',
        props: { clearable: true, max: 5 },
        type: 'rating',
      },
      {
        default: 7,
        key: 'confidence',
        label: 'Confidence',
        props: { icon: 'i-lucide-circle', max: 10 },
        type: 'rating',
      },
    ],
    id: 'rating',
    label: 'Rating',
  },
  {
    description: 'Stateless form actions with root size propagation and disabled state.',
    fields: [
      {
        key: 'primary',
        label: 'Primary action',
        // oxlint-disable-next-line no-empty-function -- demo action has nothing to run
        onClick: () => {},
        props: { icon: 'i-lucide-sparkles' },
        type: 'button',
      },
      {
        key: 'secondary',
        label: 'Secondary action',
        // oxlint-disable-next-line no-empty-function -- demo action has nothing to run
        onClick: () => {},
        props: { color: 'neutral', variant: 'outline' },
        type: 'button',
      },
      {
        disabled: () => true,
        key: 'disabled',
        label: 'Disabled action',
        // oxlint-disable-next-line no-empty-function -- demo action is unreachable while disabled
        onClick: () => {},
        type: 'button',
      },
    ],
    id: 'button',
    label: 'Button',
  },
  {
    description: 'Passthrough card container, child spacing, and form-grid integration.',
    fields: [
      {
        description: 'Children write at the current form level.',
        fields: [
          { key: 'headline', label: 'Headline', type: 'text', validation: required },
          {
            key: 'status',
            label: 'Status',
            options: ['draft', 'review', 'published'],
            type: 'select',
          },
        ],
        key: 'profileCard',
        label: 'Card passthrough',
        type: 'card',
      },
    ],
    id: 'card',
    label: 'Card',
  },
  {
    description: 'Passthrough vertical layout for grouped content without extra state nesting.',
    fields: [
      {
        fields: [
          { key: 'title', label: 'Title', type: 'text' },
          { key: 'notes', label: 'Notes', type: 'textarea' },
          { default: true, key: 'enabled', label: 'Enabled', type: 'switch' },
        ],
        key: 'column',
        label: 'Column passthrough',
        type: 'column',
      },
    ],
    id: 'column',
    label: 'Column',
  },
]

export function getFormFieldPlayground(id: string) {
  return formFieldPlaygrounds.find((definition) => definition.id === id)
}

export function getFormFieldPlaygroundFields(definition: FormFieldPlaygroundDefinition) {
  if (!definition.groups?.length) {
    return definition.fields
  }

  const groupsByField = new Map(definition.groups.map((group) => [group.before, group]))
  return definition.fields.flatMap((field, index): readonly FormField[] => {
    const group = groupsByField.get(field.key)
    if (!group) {
      return [field]
    }

    const section: FormField[] = [
      {
        key: `__playground-section-${index}`,
        label: group.label,
        type: 'divider',
      },
    ]
    if (group.description) {
      section.push({
        content: group.description,
        key: `__playground-section-info-${index}`,
        type: 'info',
      })
    }
    section.push(field)
    return section
  })
}
