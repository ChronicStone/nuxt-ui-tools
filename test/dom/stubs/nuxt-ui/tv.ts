// A small stand-in for Nuxt UI's tailwind-variants helper: slots plus the chosen variants' classes.
type Classes = Record<string, string>
type Config = {
  extend?: Config
  slots?: Classes
  variants?: Record<string, Record<string, Classes>>
}

function slotsOf(config: Config, props: Record<string, unknown>): Classes {
  const inherited = config.extend ? slotsOf(config.extend, props) : {}
  const merged: Classes = { ...inherited }
  for (const [slot, value] of Object.entries(config.slots ?? {})) {
    merged[slot] = [merged[slot], value].filter(Boolean).join(' ')
  }
  for (const [variant, options] of Object.entries(config.variants ?? {})) {
    const chosen = options[String(props[variant])]
    for (const [slot, value] of Object.entries(chosen ?? {})) {
      merged[slot] = [merged[slot], value].filter(Boolean).join(' ')
    }
  }
  return merged
}

export function tv(config: Config) {
  const make = (props: Record<string, unknown> = {}) => {
    const slots = slotsOf(config, props)
    return new Proxy(
      {},
      {
        get:
          (_target, slot: string) =>
          (input: { class?: unknown } = {}) =>
            [slots[slot], ...[input.class].flat(3)].filter(Boolean).join(' '),
      },
    )
  }
  return Object.assign(make, { config })
}
