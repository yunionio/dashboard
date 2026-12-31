import { Manager } from '@/utils/manager'
import { getAiproxySelectParams } from '../constants/aiproxyResources'
import {
  HEALTH_EVENT_TYPES,
  REASON_CLASSES,
  healthEventTypeLabel,
  reasonClassLabel,
  scopeTypeLabel,
} from './aiproxyFormat'
import { resolveRequestRecordTimeRange } from './aiproxyRequestRecordListFilters'

export const HEALTH_EVENT_SCOPE_TYPES = [
  'key',
  'provider',
  'model',
  'route',
  'route_target',
  'route_strategy',
]

const DIRECT_STRING_KEYS = [
  'request_id',
  'scope_id',
]

export function defaultAiproxyHealthEventListFilter () {
  return {}
}

export function omittedAiproxyHealthEventFilterKeys (fixedParams = {}, { hideScope = false } = {}) {
  const keys = []
  const fixed = fixedParams || {}
  if (fixed.route_id) keys.push('route_id')
  if (fixed.credential_id) keys.push('credential_name')
  if (hideScope || (fixed.scope_type && fixed.scope_id)) {
    keys.push('scope_type', 'scope_id', 'credential_name')
  } else if (fixed.scope_type) {
    keys.push('scope_type')
  }
  return keys
}

function filterScalar (value) {
  if (value == null) return ''
  if (Array.isArray(value)) {
    const first = value.find(v => String(v == null ? '' : v).trim())
    return first == null ? '' : String(first).trim()
  }
  return String(value).trim()
}

function stringDistinctItems (values) {
  if (!Array.isArray(values)) return []
  return values
    .map(value => String(value == null ? '' : value).trim())
    .filter(Boolean)
    .map(value => ({ key: value, label: value }))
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
  vm.healthEventCredentialNameToId = nameToId
  return { data: { name: names } }
}

/**
 * @param {import('vue').default} vm
 * @param {{ omitKeys?: string[] }} [options]
 */
export function buildAiproxyHealthEventFilterOptions (vm, { omitKeys = [] } = {}) {
  const omit = new Set(omitKeys)
  const add = (key, option) => {
    if (!omit.has(key)) opts[key] = option
  }
  const opts = {}

  add('event_type', {
    label: vm.$t('aice.aiproxy.observability.event_type'),
    dropdown: true,
    multiple: false,
    items: HEALTH_EVENT_TYPES.map(value => ({
      key: value,
      label: healthEventTypeLabel(value, vm),
    })),
  })
  add('reason_class', {
    label: vm.$t('aice.aiproxy.observability.reason_class'),
    dropdown: true,
    multiple: false,
    items: REASON_CLASSES.map(value => ({
      key: value,
      label: reasonClassLabel(value, vm),
    })),
  })
  add('scope_type', {
    label: vm.$t('aice.aiproxy.observability.scope_type'),
    dropdown: true,
    multiple: false,
    items: HEALTH_EVENT_SCOPE_TYPES.map(value => ({
      key: value,
      label: scopeTypeLabel(value, vm),
    })),
  })
  add('scope_id', { label: vm.$t('aice.aiproxy.observability.scope_id') })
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
  add('request_id', { label: vm.$t('aice.aiproxy.request_id') })

  return opts
}

function resolveListTimeWindow (listFilter = {}, timeFilters = null) {
  if (timeFilters) {
    return resolveRequestRecordTimeRange(timeFilters)
  }
  const createdAt = listFilter.created_at
  if (Array.isArray(createdAt) && createdAt[0] && createdAt[1]) {
    return {
      start: createdAt[0],
      end: createdAt[1],
    }
  }
  return resolveRequestRecordTimeRange({ range: '1d', start: '', end: '' })
}

/**
 * Merge PageList search-box state into ai_health_events flat query params.
 */
export function mergeAiproxyHealthEventQueryParams (listFilter = {}, {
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

  const eventType = filterScalar(listFilter.event_type)
  if (eventType) out.event_type = eventType

  const reasonClass = filterScalar(listFilter.reason_class)
  if (reasonClass) out.reason_class = reasonClass

  const scopeType = filterScalar(listFilter.scope_type)
  if (scopeType) out.scope_type = scopeType

  const credentialName = filterScalar(listFilter.credential_name)
  if (credentialName) {
    const id = nameResolvers.credentialIdForName?.(credentialName)
    if (id) out.credential_id = id
  }

  return out
}
