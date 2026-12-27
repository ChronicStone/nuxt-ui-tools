import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

import {
  addPlugin,
  addVitePlugin,
  createResolver,
  defineNuxtModule,
  installModule,
} from '@nuxt/kit'
import type { VueTSConfig } from '@nuxt/schema'
import { breakpointsTailwind } from '@vueuse/core'
import type { ModuleOptions as ViewportOptions } from 'nuxt-viewport'
import typescript from 'typescript'

import { setupComponents } from './components'
import { setupImports } from './imports'
import { transformQueryPrefetchMacro } from './internals/query-prefetch-transform'
import type { DashboardUiConfig } from './runtime/dashboard/types'
import type { DisplayUiConfig } from './runtime/display/types'
import type { FormUiConfig } from './runtime/form/types'
import type { DataListUiConfig } from './runtime/table/types'
import { setupTailwindCss } from './tailwindcss'

declare module '@nuxt/schema' {
  interface NuxtOptions {
    viewport: ViewportOptions | false
  }

  interface AppConfigInput {
    nuxtUiTools?: {
      dashboard?: DashboardUiConfig
      dataList?: DataListUiConfig
      display?: DisplayUiConfig
      form?: FormUiConfig
    }
  }

  interface AppConfig {
    nuxtUiTools?: {
      dashboard?: DashboardUiConfig
      dataList?: DataListUiConfig
      display?: DisplayUiConfig
      form?: FormUiConfig
    }
  }
}

export interface ModuleOptions {
  prefix?: string
  global?: boolean
  /** Ships the thin overlay-style scrollbar stylesheet applied to every scroll container. Defaults to `true`. */
  scrollbars?: boolean
}

const viewportDefaults = {
  breakpoints: breakpointsTailwind,
  defaultBreakpoints: {
    desktop: 'lg',
    mobile: 'sm',
    tablet: 'md',
  },
  fallbackBreakpoint: 'lg',
  feature: 'minWidth',
} as const

const publicRuntimeDomains = [
  'dashboard',
  'display',
  'file-preview',
  'form',
  'i18n',
  'media',
  'query-prefetch',
  'query-state',
  'shared',
  'spreadsheet',
  'table',
] as const
const require = createRequire(import.meta.url)
const cookieEsmPath = join(dirname(require.resolve('cookiejs/package.json')), 'dist/cookie.esm.js')

export default defineNuxtModule<ModuleOptions>({
  defaults: {
    global: false,
    prefix: 'Ui',
  },
  meta: {
    compatibility: {
      nuxt: '>=4.4.0',
    },
    configKey: 'nuxtUiTools',
    docs: 'https://ui.nuxt.com/docs/getting-started/installation/nuxt',
    name: 'nuxt-ui-tools',
  },
  moduleDependencies: {
    '@nuxt/ui': {
      version: '>=4.5.1',
    },
    'nuxt-viewport': {
      version: '>=2.4.0',
    },
  },
  async setup(options, nuxt) {
    const { resolve } = createResolver(import.meta.url)
    const consumerRequire = createRequire(join(nuxt.options.rootDir, 'package.json'))
    const nuxtUiComponentsDir = dirname(consumerRequire.resolve('@nuxt/ui/components/Button.vue'))
    const nuxtUiRuntimeDir = dirname(nuxtUiComponentsDir)
    const nuxtUiRequire = createRequire(join(nuxtUiRuntimeDir, 'package.json'))
    const internationalizedDateDir = dirname(
      dirname(nuxtUiRequire.resolve('@internationalized/date')),
    )

    for (const domain of publicRuntimeDomains) {
      nuxt.options.alias[`#ui-tools/${domain}`] = resolve(`./runtime/${domain}`)
    }
    nuxt.options.alias['@nuxt/ui/components'] ??= nuxtUiComponentsDir
    nuxt.options.alias['@nuxt/ui/composables'] ??= join(nuxtUiRuntimeDir, 'composables')
    nuxt.options.alias['@nuxt/ui/runtime'] ??= nuxtUiRuntimeDir
    nuxt.options.alias['@internationalized/date'] ??= internationalizedDateDir
    nuxt.options.typescript.tsConfig ??= {}
    nuxt.options.typescript.sharedTsConfig ??= {}
    nuxt.options.typescript.nodeTsConfig ??= {}
    setupJsxCompilerOptions(nuxt.options.typescript.tsConfig)
    setupJsxCompilerOptions(nuxt.options.typescript.sharedTsConfig)
    setupJsxCompilerOptions(nuxt.options.typescript.nodeTsConfig)
    nuxt.options.vite ??= {}
    nuxt.options.vite.resolve ??= {}
    nuxt.options.vite.resolve.dedupe = [
      ...new Set([...(nuxt.options.vite.resolve.dedupe ?? []), '@nuxt/ui']),
    ]
    nuxt.options.alias.cookiejs ??= cookieEsmPath
    const dragEntryPoints = resolveDragEntryPoints(consumerRequire)
    nuxt.options.vite.optimizeDeps ??= {}
    nuxt.options.vite.optimizeDeps.include = [
      ...(nuxt.options.vite.optimizeDeps.include ?? []),
      ...dragEntryPoints,
    ]

    const viewportOptions = normalizeViewportOptions(nuxt.options.viewport)
    nuxt.options.viewport = viewportOptions
    await installModule('nuxt-viewport', viewportOptions)

    setupTailwindCss(nuxt, resolve('./runtime'))
    nuxt.options.css.push(resolve('./runtime/shared/styles/tokens.css'))
    if (options.scrollbars !== false) {
      nuxt.options.css.push(resolve('./runtime/shared/styles/scrollbars.css'))
    }
    setupImports(resolve('./runtime'))
    setupComponents(resolve('./runtime'), options)
    addPlugin(resolve('./runtime/query-prefetch/plugins/link-prefetch.client'))
    addPlugin(resolve('./runtime/form/plugins/form-api'))
    addPlugin(resolve('./runtime/file-preview/plugins/file-preview-api'))
    addPlugin(resolve('./runtime/display/plugins/display-tones'))
    addVitePlugin({
      enforce: 'pre',
      name: 'nuxt-ui-tools:query-prefetch-macro',
      transform(code, id) {
        const path = id.split('?', 1)[0] ?? id
        if (!path.endsWith('.vue') || !/[\\/]pages[\\/]/u.test(path)) {
          return
        }

        const transformed = transformQueryPrefetchMacro(typescript, code, id)
        if (!transformed || transformed === code) {
          return
        }
        return { code: transformed, map: null }
      },
    })
  },
})

/**
 * The board's drag library, for Vite to bundle ahead of time. Vite only looks for such packages in
 * the app's own code; this one is imported from inside this package and depends on CommonJS files a
 * browser cannot load as they are.
 */
function resolveDragEntryPoints(consumerRequire: NodeJS.Require) {
  const library = '@atlaskit/pragmatic-drag-and-drop'
  const entryPoints = [
    `${library}/combine`,
    `${library}/element/adapter`,
    `${library}/element/pointer-outside-of-preview`,
    `${library}/element/set-custom-native-drag-preview`,
    `${library}-hitbox/closest-edge`,
    `${library}-auto-scroll/element`,
  ]
  return isInstalled(consumerRequire)
    ? entryPoints.map((id) => `nuxt-ui-tools > ${id}`)
    : entryPoints
}

/** Whether the app has this package in its `node_modules`, rather than using it by path. */
function isInstalled(consumerRequire: NodeJS.Require) {
  const folders = consumerRequire.resolve.paths('nuxt-ui-tools') ?? []
  return folders.some((folder) => existsSync(join(folder, 'nuxt-ui-tools', 'package.json')))
}

function mergeViewportOptions(viewportOptions?: Partial<ViewportOptions>): ViewportOptions {
  return {
    breakpoints: {
      ...viewportDefaults.breakpoints,
      ...viewportOptions?.breakpoints,
    },
    cookie: viewportOptions?.cookie ?? {},
    defaultBreakpoints: {
      ...viewportDefaults.defaultBreakpoints,
      ...viewportOptions?.defaultBreakpoints,
    },
    fallbackBreakpoint: viewportOptions?.fallbackBreakpoint ?? viewportDefaults.fallbackBreakpoint,
    feature: viewportOptions?.feature ?? viewportDefaults.feature,
  }
}

function normalizeViewportOptions(
  viewportOptions: Partial<ViewportOptions> | false | undefined,
): ViewportOptions {
  if (viewportOptions === false) {
    return mergeViewportOptions()
  }
  return mergeViewportOptions(viewportOptions)
}

function setupJsxCompilerOptions(config: VueTSConfig) {
  config.compilerOptions ??= {}
  config.compilerOptions.jsx = 'preserve'
  config.compilerOptions.jsxImportSource = 'vue'
}
