import moment from 'moment'

export const DEFAULT_USAGE_RANGE = '1d'

export const USAGE_RANGE_OPTIONS = [
  { value: '1h', labelKey: 'aice.aiproxy.usage.range_past_1h' },
  { value: '6h', labelKey: 'aice.aiproxy.usage.range_past_6h' },
  { value: '12h', labelKey: 'aice.aiproxy.usage.range_past_12h' },
  { value: '1d', labelKey: 'aice.aiproxy.usage.range_past_1d' },
  { value: '7d', labelKey: 'aice.aiproxy.usage.range_past_7d' },
  { value: '1M', labelKey: 'aice.aiproxy.usage.range_past_1M' },
]

export const USAGE_RESULT_OPTIONS = [
  { value: '', labelKey: 'aice.aiproxy.usage.result_all' },
  { value: 'success', labelKey: 'aice.aiproxy.usage.result_success' },
  { value: 'failed', labelKey: 'aice.aiproxy.usage.result_failed' },
]

export const DEFAULT_USAGE_METRIC = 'tokens'

export const USAGE_METRIC_OPTIONS = [
  { value: 'tokens', labelKey: 'aice.aiproxy.usage.token_count' },
  { value: 'requests', labelKey: 'aice.aiproxy.usage.request_count_short' },
]

export const DEFAULT_TOKEN_DIMENSION = 'provider'

export const USAGE_TOKEN_DIMENSIONS = [
  { value: 'provider', labelKey: 'aice.aiproxy.usage.provider' },
  { value: 'model', labelKey: 'aice.aiproxy.usage.model' },
  { value: 'api_key', labelKey: 'aice.aiproxy.usage.api_key' },
]

export const USAGE_BREAKDOWN_DIMENSIONS = [
  { value: 'provider', labelKey: 'aice.aiproxy.usage.provider' },
  { value: 'model', labelKey: 'aice.aiproxy.usage.model' },
  { value: 'api_key', labelKey: 'aice.aiproxy.usage.api_key' },
  { value: 'auth', labelKey: 'aice.aiproxy.usage.auth_source' },
]

export function buildDefaultFilters () {
  return {
    range: DEFAULT_USAGE_RANGE,
    start: '',
    end: '',
    timezone: '',
    api_key_id: '',
    api_key_label: '',
    model: '',
    provider: '',
    source: '',
    result: '',
    auth_index: '',
  }
}

/**
 * Resolve the effective absolute time window for a filter state.
 * Returns ISO-8601 UTC strings understood by the backend.
 */
export function resolveUsageTimeRange (filters = {}, now = moment()) {
  const range = filters.range || DEFAULT_USAGE_RANGE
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
    case 'today':
      start = end.clone().startOf('day')
      break
    case 'yesterday':
      end.startOf('day')
      start = end.clone().subtract(1, 'day')
      break
    case '1d':
      start = end.clone().subtract(1, 'day')
      break
    case '7d':
      start = end.clone().subtract(7, 'day')
      break
    case '30d':
      start = end.clone().subtract(30, 'day')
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

/** Range presets supported natively by the backend; others send an explicit window. */
const BACKEND_RANGE_VALUES = ['12h', '24h', 'today', 'yesterday', '7d', '30d']

export function buildUsageQueryParams (filters = {}, extra = {}, scope = '') {
  const params = { ...extra }
  if (scope) params.scope = scope
  const range = filters.range || DEFAULT_USAGE_RANGE
  if (filters.start && filters.end) {
    params.start = filters.start
    params.end = filters.end
  } else if (BACKEND_RANGE_VALUES.includes(range)) {
    params.range = range
  } else {
    const { start, end } = resolveUsageTimeRange(filters)
    if (start && end) {
      params.start = start
      params.end = end
    }
  }
  if (filters.timezone) params.timezone = filters.timezone
  if (filters.api_key_id) params.api_key_id = filters.api_key_id
  if (filters.api_key_label) params.api_key_label = filters.api_key_label
  if (filters.model) params.model = filters.model
  if (filters.provider) params.provider = filters.provider
  if (filters.source) params.source = filters.source
  if (filters.result) params.result = filters.result
  if (filters.auth_index) params.auth_index = filters.auth_index
  return params
}

export function filtersFromRouteQuery (query = {}) {
  const filters = buildDefaultFilters()
  const range = String(query.range || DEFAULT_USAGE_RANGE)
  if (USAGE_RANGE_OPTIONS.some(item => item.value === range)) {
    filters.range = range
  } else if (query.start && query.end) {
    filters.range = 'custom'
  }
  ;['start', 'end', 'api_key_id', 'api_key_label', 'model', 'provider', 'source', 'result', 'auth_index', 'timezone'].forEach(key => {
    if (query[key]) filters[key] = String(query[key])
  })
  if (filters.range === 'custom' && (!filters.start || !filters.end)) {
    const range24 = resolveUsageTimeRange({ range: '24h' })
    filters.start = range24.start
    filters.end = range24.end
  }
  return filters
}

export function buildRouteQueryFromState ({ tab, filters, metric, dimension, tokenDimension }) {
  const query = { tab }
  const range = filters.range || DEFAULT_USAGE_RANGE
  if (range !== DEFAULT_USAGE_RANGE) query.range = range
  if (range === 'custom') {
    if (filters.start) query.start = filters.start
    if (filters.end) query.end = filters.end
  }
  ;['api_key_id', 'model', 'provider', 'source', 'result', 'auth_index'].forEach(key => {
    if (filters[key]) query[key] = filters[key]
  })
  if (metric && metric !== DEFAULT_USAGE_METRIC) query.metric = metric
  if (dimension && dimension !== 'provider') query.dimension = dimension
  if (tokenDimension && tokenDimension !== DEFAULT_TOKEN_DIMENSION) query.token_dimension = tokenDimension
  return query
}
