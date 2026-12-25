import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import type { QueryKey } from '@tanstack/vue-query'
import { computed, nextTick, onScopeDispose, ref, shallowRef, unref, watch } from 'vue'
import type { ComputedRef } from 'vue'

import type {
  FormValue,
  FormAsyncResource,
  FormField,
  FormFieldApi,
  FormFieldCallbackParams,
  FormOptionConfig,
  FormOptionValue,
  FormRemoteLoaderOptionConfig,
  FormRemoteOptionConfig,
  FormRuntime,
  FormRuntimeQueryOptions,
} from '../types'
import { createFormFieldInstance } from '../utils/field-instance'
import {
  formOptionKey,
  mergeResolvedOptions,
  normalizeOptionItem,
  normalizeOptionItems,
  normalizeOptionSelection,
  readOptionSource,
  resolveOptionGroupKey,
} from '../utils/options'
import type { FormOptionKeys, ResolvedFormOption } from '../utils/options'
import { isRecord, relativePathSegments } from '../utils/path'
import {
  isBoolean,
  isFunction,
  isNumber,
  isObject,
  isPromise,
  isString,
  isUndefined,
} from '../utils/predicate'
import { resolveFormText } from '../utils/text'
import { useRemoteFieldOptions } from './use-remote-field-options'

export function useFieldOptions(params: {
  field: () => FormField
  path: () => readonly string[]
  api: ComputedRef<FormFieldApi>
  callbackParams: ComputedRef<FormFieldCallbackParams>
  register: FormRuntime['registerFieldOptions']
  refreshFieldOptions: FormRuntime['refreshFieldOptions']
}) {
  const promiseOptions = shallowRef<readonly FormValue[]>([])
  const createdOptions = shallowRef<readonly FormValue[]>([])
  const promisePending = ref<boolean>(false)
  const promiseFetching = ref<boolean>(false)
  const promiseError = ref<FormValue | null>(null)
  const promiseRun = ref<number>(0)
  const refreshRun = ref<number>(0)
  const promiseResolution = shallowRef<Promise<void> | null>(null)
  const creating = ref<boolean>(false)
  const remoteConfig = computed(() => resolveRemoteOptionConfig(params.field()))
  const optionKeys = computed<FormOptionKeys>(() => ({
    ...resolveOptionKeys(params.field()),
    group: resolveOptionGroupKey(params.field()),
  }))
  const remote = useRemoteFieldOptions({
    api: params.api,
    callbackParams: params.callbackParams,
    config: remoteConfig,
    multiple: () =>
      createFormFieldInstance(params.field()).type.is('tag') ||
      Object.getOwnPropertyDescriptor(params.field(), 'multiple')?.value === true,
    optionKeys,
    selects: () => !createFormFieldInstance(params.field()).type.is('text'),
  })
  const trackedOptionSource = computed(() => {
    void refreshRun.value
    if (remoteConfig.value) {
      return emptyTrackedOptionSource()
    }
    return resolveTrackedOptionSource(params.field(), params.callbackParams.value)
  })
  const resolvedSource = computed(() => {
    const { source } = trackedOptionSource.value
    return isRuntimeQueryOptions(source) && isDisabledQueryOptions(source) ? [] : source
  })
  const contextResources = computed(() => {
    const { ctx } = params.callbackParams.value
    if (!isRecord(ctx)) {
      return []
    }
    return trackedOptionSource.value.contextKeys
      .map((key) => Object.getOwnPropertyDescriptor(ctx, key)?.value)
      .filter(isAsyncResource)
  })
  const contextPending = computed<boolean>(() =>
    contextResources.value.some((resource) => resource.pending && isUndefined(resource.value)),
  )
  const contextFetching = computed<boolean>(() =>
    contextResources.value.some((resource) => resource.fetching && !isUndefined(resource.value)),
  )
  const contextError = computed<FormValue | null>(
    () => contextResources.value.find((resource) => resource.error !== null)?.error ?? null,
  )
  const optionConfig = computed(() => resolveOptionConfig(params.field()))
  const declaresOptions = computed(
    () =>
      createFormFieldInstance(params.field()).capability.has('options') &&
      !isUndefined(Object.getOwnPropertyDescriptor(params.field(), 'options')?.value),
  )
  const querySource = computed(() => {
    const source = resolvedSource.value
    return isRuntimeQueryOptions(source) ? source : null
  })

  const optionQuery = useQuery<FormValue, Error, FormValue, QueryKey>(
    computed(() => {
      const source = querySource.value
      if (!source) {
        return {
          enabled: false,
          queryFn: async () => [],
          queryKey: ['form-options', params.path().join('.'), 'disabled'],
        }
      }

      return {
        placeholderData: keepPreviousData,
        ...source,
      }
    }),
  )

  watch(
    resolvedSource,
    async (source) => {
      if (isRuntimeQueryOptions(source)) {
        promisePending.value = false
        promiseFetching.value = false
        promiseError.value = null
        return
      }

      if (Array.isArray(source)) {
        promiseOptions.value = source
        promisePending.value = false
        promiseFetching.value = false
        promiseError.value = null
        return
      }

      if (!isPromise(source)) {
        promiseOptions.value = []
        promisePending.value = false
        promiseFetching.value = false
        promiseError.value = null
        return
      }

      const resolution = resolvePromiseOptions(source)
      promiseResolution.value = resolution
      await resolution
      if (promiseResolution.value === resolution) {
        promiseResolution.value = null
      }
    },
    { immediate: true },
  )

  const sourceItems = computed<readonly ResolvedFormOption[]>(() => {
    if (remoteConfig.value) {
      return remote.items.value
    }
    if (querySource.value) {
      const data = unref(optionQuery.data)
      return normalizeOptionItems(Array.isArray(data) ? data : [], optionKeys.value)
    }
    return normalizeOptionItems(promiseOptions.value, optionKeys.value)
  })
  const items = computed<readonly ResolvedFormOption[]>(() =>
    mergeResolvedOptions(
      sourceItems.value,
      normalizeOptionItems(createdOptions.value, optionKeys.value),
    ),
  )
  const hasItems = computed<boolean>(() => items.value.length > 0)
  const selectedItems = computed<readonly ResolvedFormOption[]>(() => {
    if (remoteConfig.value) {
      return remote.selectedItems.value
    }
    const current = params.api.value.value.get()
    const selected = Array.isArray(current) ? current.filter(isOptionValue) : [current]
    const keys = new Set(selected.filter(isOptionValue).map(formOptionKey))
    return items.value.filter((item) => keys.has(formOptionKey(item.value)))
  })
  const pending = computed<boolean>(() => {
    if (remoteConfig.value) {
      return remote.pending.value
    }
    if (contextPending.value && !hasItems.value) {
      return true
    }
    if (querySource.value) {
      return unref(optionQuery.isPending) && !hasItems.value
    }
    return promisePending.value && !hasItems.value
  })
  const fetching = computed<boolean>(() => {
    if (remoteConfig.value) {
      return remote.fetching.value
    }
    if (contextFetching.value && hasItems.value) {
      return true
    }
    if (querySource.value) {
      return unref(optionQuery.isFetching) && hasItems.value
    }
    return promiseFetching.value && hasItems.value
  })
  const loading = computed<boolean>(() => pending.value)
  const error = computed<FormValue | null>(() => {
    if (remoteConfig.value) {
      return remote.error.value
    }
    if (contextError.value !== null) {
      return contextError.value
    }
    if (trackedOptionSource.value.error !== null) {
      return trackedOptionSource.value.error
    }
    if (querySource.value) {
      return unref(optionQuery.error) ?? null
    }
    return promiseError.value
  })
  const refreshable = computed<boolean>(() => optionConfig.value?.allowOptionsRefresh === true)
  const creatable = computed<boolean>(() => hasCreateHandler(optionConfig.value?.create))
  const createLabel = computed<string | undefined>(() =>
    resolveFormText(optionConfig.value?.create?.label),
  )
  const disableOnLoading = computed<boolean>(
    () => !remoteConfig.value && optionConfig.value?.disableOnLoading !== false,
  )
  const selectCreatedOption = computed<boolean>(
    () => optionConfig.value?.create?.selectOnCreation !== false,
  )

  const state = {
    activate: remote.activate,
    add,
    creatable,
    create,
    createLabel,
    creating: computed(() => creating.value),
    disableOnLoading,
    error,
    fetching,
    hasMore: remote.hasMore,
    items,
    loadChildren: remote.loadChildren,
    loadMore: remote.loadMore,
    loading,
    loadingMore: remote.loadingMore,
    pending,
    prefetchDistance: remote.prefetchDistance,
    refresh,
    refreshable,
    remote: remote.remote,
    retry: remote.retry,
    retryable: remote.retryable,
    search: remote.search,
    selectCreatedOption,
    selectedItems,
    setSearch: remote.setSearch,
  }

  const unregister = params.register(params.path(), state)
  onScopeDispose(unregister)

  watch(
    sourceItems,
    (nextOptions, previousOptions) => {
      const config = optionConfig.value
      if (config && 'onOptionsChange' in config && config.onOptionsChange) {
        config.onOptionsChange(nextOptions, {
          ...params.callbackParams.value,
          previousOptions: previousOptions ?? [],
        })
      }
    },
    { immediate: true },
  )

  watch(items, (nextOptions) => clearInvalidValue(nextOptions), { immediate: true })

  async function refresh() {
    if (remoteConfig.value) {
      await remote.refresh()
      return
    }
    await Promise.all(contextResources.value.map((resource) => resource.refresh()))
    if (querySource.value) {
      await optionQuery.refetch()
      return
    }

    refreshRun.value += 1
    await nextTick()
    await promiseResolution.value
  }

  function add(option: FormValue) {
    const normalized = normalizeOptionItem(option, optionKeys.value)
    if (items.value.some((item) => formOptionKey(item.value) === formOptionKey(normalized.value))) {
      return normalized
    }
    createdOptions.value = [...createdOptions.value, option]
    return normalized
  }

  async function create(label?: string) {
    const normalizedLabel = label?.trim() ?? ''
    if ((!isUndefined(label) && !normalizedLabel) || creating.value) {
      return null
    }

    const createOption = optionConfig.value?.create
    if (!isRecord(createOption)) {
      return null
    }

    const handler = Object.getOwnPropertyDescriptor(createOption, 'handler')?.value
    if (!isFunction(handler)) {
      return null
    }

    creating.value = true
    try {
      const result = await handler({
        ...params.callbackParams.value,
        label: normalizedLabel,
      })
      if (result === null || isUndefined(result)) {
        return null
      }

      const normalized = add(result)
      if (selectCreatedOption.value) {
        selectOption(normalized.value)
      }
      await params.refreshFieldOptions(
        resolveRevalidatePaths(params.path(), createOption.revalidateFieldOptions ?? []),
      )
      return normalized
    } finally {
      creating.value = false
    }
  }

  function selectOption(value: FormOptionValue) {
    if (Object.getOwnPropertyDescriptor(params.field(), 'multiple')?.value !== true) {
      params.api.value.value.set(value)
      return
    }

    const current = params.api.value.value.get()
    const selected = Array.isArray(current) ? current.filter(isOptionValue) : []
    if (selected.some((item) => formOptionKey(item) === formOptionKey(value))) {
      return
    }
    params.api.value.value.set([...selected, value])
  }

  function clearInvalidValue(options: readonly ResolvedFormOption[]) {
    if (remoteConfig.value || pending.value || error.value !== null) {
      return
    }
    if (!declaresOptions.value || optionConfig.value?.clearOnInvalid === false) {
      return
    }
    // A tag field that accepts typed values keeps them even though no option lists them.
    if (acceptsUnlistedValues(params.field(), params.callbackParams.value)) {
      return
    }

    const current = params.api.value.value.get()
    const nextValue = normalizeOptionSelection(current, options)
    if (!hasSelectionChanged(current, nextValue)) {
      return
    }
    params.api.value.value.set(nextValue)
  }

  async function resolvePromiseOptions(source: Promise<FormValue>) {
    const run = promiseRun.value + 1
    promiseRun.value = run
    promisePending.value = promiseOptions.value.length === 0
    promiseFetching.value = promiseOptions.value.length > 0

    try {
      const result = await source
      if (promiseRun.value !== run) {
        return
      }

      promiseOptions.value = Array.isArray(result) ? result : []
      promiseError.value = null
    } catch (caughtError) {
      if (promiseRun.value !== run) {
        return
      }
      promiseError.value = caughtError
    } finally {
      if (promiseRun.value === run) {
        promisePending.value = false
        promiseFetching.value = false
      }
    }
  }

  return state
}

function resolveRemoteOptionConfig(field: FormField): FormRemoteOptionConfig<FormValue> | null {
  if (!createFormFieldInstance(field).capability.has('options')) {
    return null
  }
  const options = Object.getOwnPropertyDescriptor(field, 'options')?.value
  if (isRemoteLoaderOptionConfig(options)) {
    const { loader, ...fieldOptions } = options
    return {
      ...fieldOptions,
      pagination: loader.pagination,
      queryKeyFor: loader.queryKeyFor,
      resolveSelected: loader.resolveSelected,
      search: loader.search,
      selectedQueryKeyFor: loader.selectedQueryKeyFor,
      load: loader.load,
    }
  }
  return isRemoteOptionConfig(options) ? options : null
}

function isRemoteLoaderOptionConfig(
  value: FormValue,
): value is FormRemoteLoaderOptionConfig<FormValue> {
  if (!isRecord(value) || value.mode !== 'remote' || !isRecord(value.loader)) {
    return false
  }
  const { loader } = value
  return (
    isFunction(loader.load) && isFunction(loader.resolveSelected) && isRecord(loader.pagination)
  )
}

function isRemoteOptionConfig(value: FormValue): value is FormRemoteOptionConfig<FormValue> {
  return (
    isRecord(value) &&
    value.mode === 'remote' &&
    isFunction(Object.getOwnPropertyDescriptor(value, 'load')?.value) &&
    isRecord(value.pagination)
  )
}

type FormFieldOptionConfig =
  | FormOptionConfig<FormValue>
  | FormRemoteOptionConfig<FormValue>
  | FormRemoteLoaderOptionConfig<FormValue>

function resolveOptionConfig(field: FormField): FormFieldOptionConfig | undefined {
  if (!createFormFieldInstance(field).capability.has('options')) {
    return undefined
  }
  const options = Object.getOwnPropertyDescriptor(field, 'options')?.value
  return isFormOptionConfig(options) ? options : undefined
}

function resolveOptionSource(field: FormField, params: FormFieldCallbackParams) {
  if (!createFormFieldInstance(field).capability.has('options')) {
    return []
  }

  const source = readOptionSource(field)
  return isFunction(source) ? source(params) : source
}

interface TrackedOptionSource {
  contextKeys: readonly string[]
  error: FormValue
  source: FormValue
}

function emptyTrackedOptionSource(): TrackedOptionSource {
  return { contextKeys: [], error: null, source: [] }
}

function resolveTrackedOptionSource(
  field: FormField,
  params: FormFieldCallbackParams,
): TrackedOptionSource {
  const contextKeys = new Set<string>()
  const trackedParams = {
    ...params,
    ctx: trackContextAccess(params.ctx, contextKeys),
  }

  try {
    return {
      contextKeys: [...contextKeys],
      error: null,
      source: resolveOptionSource(field, trackedParams),
    }
  } catch (error) {
    return { contextKeys: [...contextKeys], error, source: null }
  }
}

function resolveOptionKeys(field: FormField): FormOptionKeys {
  if (!createFormFieldInstance(field).type.isAny(['tree', 'tree-select', 'cascader'])) {
    return {}
  }
  return {
    children: resolveStringProperty(field, 'childrenKey'),
    label: resolveStringProperty(field, 'labelKey'),
    value: resolveStringProperty(field, 'valueKey'),
  }
}

function resolveStringProperty(value: FormValue, key: string) {
  if (!isObject(value)) {
    return
  }
  const property = Object.getOwnPropertyDescriptor(value, key)?.value
  return isString(property) ? property : undefined
}

function trackContextAccess(ctx: FormFieldCallbackParams['ctx'], contextKeys: Set<string>) {
  return new Proxy(ctx, {
    get(target, property) {
      if (isString(property)) {
        contextKeys.add(property)
      }
      return Object.getOwnPropertyDescriptor(target, property)?.value
    },
  })
}

/**
 * A query source that states `enabled: false` offers no options yet, so a dependent field waits
 * idle instead of loading until its dependencies enable the query.
 */
function isDisabledQueryOptions(source: FormRuntimeQueryOptions) {
  return Object.getOwnPropertyDescriptor(source, 'enabled')?.value === false
}

function isRuntimeQueryOptions(value: FormValue): value is FormRuntimeQueryOptions {
  if (!isRecord(value)) {
    return false
  }
  const queryKey = Object.getOwnPropertyDescriptor(value, 'queryKey')?.value
  return Array.isArray(queryKey)
}

function isAsyncResource(value: FormValue): value is FormAsyncResource<FormValue> {
  if (!isRecord(value)) {
    return false
  }
  return (
    'pending' in value && 'fetching' in value && 'refresh' in value && isFunction(value.refresh)
  )
}

function isFormOptionConfig(value: FormValue): value is FormFieldOptionConfig {
  return isRecord(value) && ('source' in value || value.mode === 'remote')
}

function hasCreateHandler(value: FormValue) {
  if (!isRecord(value)) {
    return false
  }
  return isFunction(Object.getOwnPropertyDescriptor(value, 'handler')?.value)
}

function resolveRevalidatePaths(path: readonly string[], revalidatePaths: readonly string[]) {
  const parentPath = path.slice(0, -1)
  return revalidatePaths.map((revalidatePath) => {
    if (revalidatePath.startsWith('$parent')) {
      return relativePathSegments(parentPath, revalidatePath)
    }
    return revalidatePath
  })
}

function hasSelectionChanged(current: FormValue, next: FormValue) {
  if (!Array.isArray(current) || !Array.isArray(next)) {
    return current !== next
  }
  if (current.length !== next.length) {
    return true
  }
  return current.some((value, index) => value !== next[index])
}

function isOptionValue(value: FormValue): value is FormOptionValue {
  return isString(value) || isNumber(value) || isBoolean(value)
}

function acceptsUnlistedValues(field: FormField, params: FormFieldCallbackParams) {
  if (!createFormFieldInstance(field).type.is('tag')) {
    return false
  }
  const authored = Object.getOwnPropertyDescriptor(field, 'props')?.value
  const props = isFunction(authored) ? authored(params) : authored
  return !isRecord(props) || props.allowCustom !== false
}
