import { inject, provide } from 'vue'
import type { InjectionKey, ShallowRef } from 'vue'

/**
 * The outlet a section offers in its header, beside its title: an element a field can teleport a
 * control into, such as the switch of tabs with `placement: 'header'`. It holds `null` until the
 * header is mounted.
 */
type SectionHeaderOutlet = Readonly<ShallowRef<HTMLElement | null>>

const SECTION_HEADER_OUTLET: InjectionKey<SectionHeaderOutlet> = Symbol(
  'nut-form-section-header-outlet',
)

export function provideSectionHeaderOutlet(outlet: SectionHeaderOutlet) {
  provide(SECTION_HEADER_OUTLET, outlet)
}

/** The header outlet of the section around the caller, if it has one. */
export function useSectionHeaderOutlet() {
  return inject(SECTION_HEADER_OUTLET, undefined)
}
