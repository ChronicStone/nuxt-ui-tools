// The slots and variants of Nuxt UI's checkbox theme that the table's own checkbox reads.
export default {
  slots: {
    root: 'relative flex items-start',
    container: 'flex items-center',
    base: 'rounded-sm ring ring-inset ring-accented overflow-hidden',
    indicator: 'flex items-center justify-center size-full text-inverted',
    icon: 'shrink-0',
  },
  variants: {
    color: { primary: { indicator: 'bg-primary' }, neutral: { indicator: 'bg-inverted' } },
    indicator: { start: { root: 'flex-row' } },
    size: { md: { base: 'size-4', icon: 'size-3.5', container: 'h-5' } },
    disabled: { true: { base: 'cursor-not-allowed' } },
  },
}
