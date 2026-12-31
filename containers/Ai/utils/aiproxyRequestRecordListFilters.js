import moment from 'moment'

import { Manager } from '@/utils/manager'
import { getAiproxySelectParams } from '../constants/aiproxyResources'
import { requestStatusLabel } from './aiproxyFormat'
import { UNATTRIBUTED_PROVIDER_ID } from '../views/aiproxy-usage/utils/usageFormat'

const REQUEST_RECORD_DEFAULT_RANGE = '1d'

const BACKEND_USAGE_RANGE_VALUES = ['12h', '24h', 'today', 'yesterday', '7d', '30d']

export function resolveRequestRecordTimeRange (filters = {}, now = moment()) {
  const range = filters.range || REQUEST_RECORD_DEFAULT_RANGE
  if (range === 'custom') {
    return { start: filters.start || '', end: filters.end || '' }
  }
  const end = now.clone()
  let start = end.clone()
  switch (range) {
    case '1h':
      start = end.clone().subtract(1, 'hour')
      break
    case '6h':
      start = end.clone().subtract(6, 'hour')
      break
    case '12h':
      start = end.clone().subtract(12, 'hour')
      break
    case '24h':
      start = end.clone().subtract(24, 'hour')
      break
    case '1d':
      start = end.clone().subtract(1, 'day')
      break
    case '7d':
      start = end.clone().subtract(7, 'day')
      break
    case '1M':
      start = end.clone().subtract(1, 'month')
      break
    default:
      start = end.clone().subtract(24, 'hour')
  }
  return {
    start: start.utc().format('YYYY-MM-DDTHH:mm:ss[Z]'),
    end: end.utc().format('YYYY-MM-DDTHH:mm:ss[Z]'),
  }
}

function buildDistinctQueryTimeParams (timeFilters = {}, extra = {}, scope = '') {
  const params = { ...extra }
  if (scope) params.scope = scope
  const range = timeFilters.range || REQUEST_RECORD_DEFAULT_RANGE
  if (timeFilters.start && timeFilters.end) {
    params.start = timeFilters.start
    params.end = timeFilters.end
  } else if (BACKEND_USAGE_RANGE_VALUES.includes(range)) {
    params.range = range
  } else {
    const { start, end } = resolveRequestRecordTimeRange(timeFilters)
    if (start && end) {
      params.start = start
      params.end = end
    }
  }
  if (timeFilters.timezone) params.timezone = timeFilters.timezone
  return params
}

const DIRECT_STRING_KEYS = [
  'request_id',
  'trace_id',
  'upstream_request_id',
  'route_id',
  'error_code',
]

/** List columns mirrored from search-box filters; hidden until user shows them. */
export const AIPROXY_REQUEST_RECORD_MIRROR_COLUMN_FIELDS = [
  'trace_id',
  'upstream_request_id',
  'model_id',
  'provider_id',
  'has_fallback',
  'is_test',
]

export function defaultAiproxyRequestRecordListFilter () {
  return {}
}

export function omittedAiproxyRequestRecordFilterKeys (fixedParams = {}) {
  const keys = []
  if (fixedParams.route_id) keys.push('route_id')
  if (fixedParams.api_key_id) keys.push('api_key_name')
  if (fixedParams.credential_id) keys.push('credential_name')
  if (fixedParams.provider_id) keys.push('provider_name')
  return keys
}

function boolFilterItems (vm) {
  return [
    { key: 'true', label: vm.$t('aice.aiproxy.observability.bool_yes') },
    { key: 'false', label: vm.$t('aice.aiproxy.observability.bool_no') },
  ]
}

function stringDistinctItems (values) {
  if (!Array.isArray(values)) return []
  return values
    .map(value => String(value == null ? '' : value).trim())
    .filter(Boolean)
    .map(value => ({ key: value, label: value }))
}

function usageDistinctParams (vm, params = {}) {
  const timeFilters = vm.usageTimeFilters || {}
  const usageParams = buildDistinctQueryTimeParams(timeFilters, {}, vm.$store.getters.scope)
  if (params.since) {
    usageParams.start = params.since
    delete usageParams.range
  }
  if (params.until) {
    usageParams.end = params.until
    delete usageParams.range
  }
  return {
    ...usageParams,
    scope: vm.$store.getters.scope,
  }
}

function usageEventsDistinctFilter (vm, { label, usageField, distinctKey, fetchMethod, mapper }) {
  return {
    label,
    dropdown: true,
    multiple: false,
    distinctField: {
      type: 'field',
      key: distinctKey || usageField,
      afterFetch: values => stringDistinctItems(values),
    },
    fetchMethod: fetchMethod || (params => {
      const manager = new Manager('ai_proxy_usage', 'v2')
      return manager.getSpecific({
        id: 'events',
        spec: 'distinct-field',
        params: {
          ...usageDistinctParams(vm, params),
          field: usageField,
        },
      })
    }),
    mapper,
  }
}

async function fetchApiKeyNameDistinct (vm, params) {
  const manager = new Manager('ai_proxy_usage', 'v2')
  const base = usageDistinctParams(vm, params)
  const [distinctRes, optionsRes] = await Promise.all([
    manager.getSpecific({
      id: 'events',
      spec: 'distinct-field',
      params: { ...base, field: 'api_key_name' },
    }),
    manager.get({ id: 'api-keys-options', params: base }),
  ])
  const nameToId = {}
  ;[].concat(optionsRes?.data?.overview || [], optionsRes?.data?.analysis || []).forEach(item => {
    if (!item?.id) return
    const name = String(item.name || item.label || item.display_key || item.id).trim()
    if (name) nameToId[name] = item.id
  })
  vm.requestRecordApiKeyNameToId = nameToId
  return distinctRes
}

async function fetchCredentialNameDistinct (vm, params) {
  const manager = new Manager('ai_keys', 'v2')
  const { data } = await manager.list({
    params: {
      ...getAiproxySelectParams(vm, 'ai_keys'),
      scope: vm.$store.getters.scope,
      limit: 200,
      ...params,
    },
  })
  const rows = (data && data.data) || []
  const nameToId = {}
  const names = []
  rows.forEach(row => {
    const name = String(row.name || row.id || '').trim()
    if (!name) return
    nameToId[name] = row.id
    if (!names.includes(name)) names.push(name)
  })
  names.sort()
  vm.requestRecordCredentialNameToId = nameToId
  return { data: { name: names } }
}

/**
 * @param {import('vue').default} vm
 * @param {{ omitKeys?: string[] }} [options]
 */
export function buildAiproxyRequestRecordFilterOptions (vm, { omitKeys = [] } = {}) {
  const omit = new Set(omitKeys)
  const add = (key, option) => {
    if (!omit.has(key)) opts[key] = option
  }
  const opts = {}

  add('status', {
    label: vm.$t('aice.aiproxy.observability.status'),
    dropdown: true,
    multiple: false,
    items: ['success', 'degraded', 'failure'].map(value => ({
      key: value,
      label: requestStatusLabel(value, vm),
    })),
  })
  add('api_key_name', {
    ...usageEventsDistinctFilter(vm, {
      label: vm.$t('aice.aiproxy.virtual_key'),
      usageField: 'api_key_name',
    }),
    fetchMethod: params => fetchApiKeyNameDistinct(vm, params),
  })
  add('credential_name', {
    label: vm.$t('aice.aiproxy.observability.credential'),
    dropdown: true,
    multiple: false,
    distinctField: {
      type: 'field',
      key: 'name',
      afterFetch: values => stringDistinctItems(values),
    },
    fetchMethod: params => fetchCredentialNameDistinct(vm, params),
  })
  add('model_key', usageEventsDistinctFilter(vm, {
    label: vm.$t('aice.aiproxy.model'),
    usageField: 'model',
    distinctKey: 'model',
  }))
  add('provider_name', usageEventsDistinctFilter(vm, {
    label: vm.$t('aice.aiproxy.provider'),
    usageField: 'provider',
    distinctKey: 'provider',
    mapper: items => (items || []).map(item => {
      if (item.key === UNATTRIBUTED_PROVIDER_ID) {
        return {
          ...item,
          label: vm.$t('aice.aiproxy.usage.provider_unattributed'),
        }
      }
      return item
    }),
  }))

  add('route_id', { label: vm.$t('aice.aiproxy.routing') })
  add('has_fallback', {
    label: vm.$t('aice.aiproxy.observability.fallback'),
    dropdown: true,
    items: boolFilterItems(vm),
  })
  add('is_test', {
    label: vm.$t('aice.aiproxy.observability.is_test'),
    dropdown: true,
    items: boolFilterItems(vm),
  })
  add('request_id', { label: vm.$t('aice.aiproxy.request_id') })
  add('trace_id', { label: vm.$t('aice.aiproxy.trace_id') })
  add('upstream_request_id', { label: vm.$t('aice.aiproxy.observability.upstream_request_id') })
  add('error_code', { label: vm.$t('aice.aiproxy.observability.error_code') })

  return opts
}

function filterScalar (value) {
  if (value == null) return ''
  if (Array.isArray(value)) {
    const first = value.find(v => String(v == null ? '' : v).trim())
    return first == null ? '' : String(first).trim()
  }
  return String(value).trim()
}

function resolveListTimeWindow (listFilter = {}, timeFilters = null) {
  if (timeFilters) {
    return resolveRequestRecordTimeRange(timeFilters)
  }
  const startedAt = listFilter.started_at
  if (Array.isArray(startedAt) && startedAt[0] && startedAt[1]) {
    return {
      start: moment(startedAt[0]).utc().format('YYYY-MM-DDTHH:mm:ss[Z]'),
      end: moment(startedAt[1]).utc().format('YYYY-MM-DDTHH:mm:ss[Z]'),
    }
  }
  return resolveRequestRecordTimeRange({ range: REQUEST_RECORD_DEFAULT_RANGE, start: '', end: '' })
}

function parseBoolFilterValue (value) {
  const scalar = filterScalar(value)
  if (scalar === 'true') return true
  if (scalar === 'false') return false
  return undefined
}

/**
 * Merge PageList search-box state into ai_request_records flat query params.
 */
export function mergeAiproxyRequestRecordQueryParams (listFilter = {}, {
  baseParams = {},
  timeFilters = null,
  nameResolvers = {},
} = {}) {
  const out = { ...(baseParams || {}) }
  const { start, end } = resolveListTimeWindow(listFilter, timeFilters)
  if (start) out.since = start
  if (end) out.until = end

  DIRECT_STRING_KEYS.forEach(key => {
    const val = filterScalar(listFilter[key])
    if (val) out[key] = val
  })

  const status = filterScalar(listFilter.status)
  if (status) out.status = status

  const modelKey = filterScalar(listFilter.model_key)
  if (modelKey) out.model = modelKey

  const providerName = filterScalar(listFilter.provider_name)
  if (providerName) out.provider = providerName

  const apiKeyName = filterScalar(listFilter.api_key_name)
  if (apiKeyName) {
    const id = nameResolvers.apiKeyIdForName?.(apiKeyName)
    if (id) out.api_key_id = id
  }

  const credentialName = filterScalar(listFilter.credential_name)
  if (credentialName) {
    const id = nameResolvers.credentialIdForName?.(credentialName)
    if (id) out.credential_id = id
  }

  const isTest = parseBoolFilterValue(listFilter.is_test)
  if (isTest !== undefined) out.is_test = isTest
  const hasFallback = parseBoolFilterValue(listFilter.has_fallback)
  if (hasFallback !== undefined) out.has_fallback = hasFallback

  return out
}
