// The type of Nuxt UI's generated checkbox theme (`#build/ui/checkbox`). The module is generated in
// the consuming app's build, so the engine's own type check reads this shape instead; it keeps the
// variant keys the table's checkbox passes (`disabled` is a boolean variant, as in Nuxt UI).
type CheckboxSlot =
  | 'root'
  | 'container'
  | 'base'
  | 'indicator'
  | 'icon'
  | 'wrapper'
  | 'label'
  | 'description'
type VariantClasses = Partial<Record<CheckboxSlot, string>>

declare const theme: {
  slots: Record<CheckboxSlot, string>
  variants: {
    color: Record<string, VariantClasses>
    indicator: { start: VariantClasses; end: VariantClasses; hidden: VariantClasses }
    size: {
      xs: VariantClasses
      sm: VariantClasses
      md: VariantClasses
      lg: VariantClasses
      xl: VariantClasses
    }
    disabled: { true: VariantClasses }
  }
}

export default theme
