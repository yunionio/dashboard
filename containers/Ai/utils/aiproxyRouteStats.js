// Helpers for route target traffic distribution statistics.

export const ROUTE_TRAFFIC_COLORS = [
  '#5B8FF9',
  '#61DDAA',
  '#F6BD16',
  '#7262FD',
  '#78D3F8',
  '#9661BC',
  '#F6903D',
  '#008685',
]

export function formatRouteStatsUtcHour (date) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  const pad = n => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:00:00Z`
}

export function buildRouteStatsWindow (rangeHours, now = new Date()) {
  const hours = Number(rangeHours) > 0 ? Number(rangeHours) : 24
  const current = now instanceof Date ? now : new Date(now)
  const until = new Date(current.getTime())
  until.setUTCMinutes(0, 0, 0)
  until.setUTCHours(until.getUTCHours() + 1)
  const since = new Date(until.getTime() - hours * 3600 * 1000)
  return {
    since_hour: formatRouteStatsUtcHour(since),
    until_hour: formatRouteStatsUtcHour(until),
  }
}

function toNumber (value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

export function normalizeRouteStats (payload) {
  const source = payload && typeof payload === 'object' ? payload : {}
  const targets = Array.isArray(source.targets) ? source.targets.map((item, index) => {
    const t = item && typeof item === 'object' ? item : {}
    const targetId = String(t.target_id || '')
    const modelId = String(t.model_id || '')
    const providerId = String(t.provider_id || '')
    return {
      key: `${targetId || modelId}|${providerId}|${index}`,
      target_id: targetId,
      model_id: modelId,
      model_key: String(t.model_key || ''),
      model_name: String(t.model_name || ''),
      provider_id: providerId,
      provider_key: String(t.provider_key || ''),
      provider_name: String(t.provider_name || ''),
      priority: toNumber(t.priority),
      weight: toNumber(t.weight),
      configured_share: toNumber(t.configured_share),
      enabled: t.enabled !== false,
      health_status: String(t.health_status || ''),
      health_reason: String(t.health_reason || ''),
      is_history_only: !!t.is_history_only,
      requests: toNumber(t.requests),
      successes: toNumber(t.successes),
      failures: toNumber(t.failures),
      attempts: toNumber(t.attempts),
      attempt_successes: toNumber(t.attempt_successes),
      attempt_failures: toNumber(t.attempt_failures),
      skipped_count: toNumber(t.skipped_count),
      fallback_count: toNumber(t.fallback_count),
      health_skipped_count: toNumber(t.health_skipped_count),
      uncached_input_tokens: toNumber(t.uncached_input_tokens),
      cached_read_tokens: toNumber(t.cached_read_tokens),
      cache_write_tokens: toNumber(t.cache_write_tokens),
      output_tokens: toNumber(t.output_tokens),
      reasoning_tokens: toNumber(t.reasoning_tokens),
      cost_micro: toNumber(t.cost_micro),
      currency: String(t.currency || ''),
      latency_avg_ms: toNumber(t.latency_avg_ms),
      latency_max_ms: toNumber(t.latency_max_ms),
      attempt_latency_avg_ms: toNumber(t.attempt_latency_avg_ms),
      last_error_class: String(t.last_error_class || ''),
      last_error_message: String(t.last_error_message || ''),
      share: toNumber(t.share),
    }
  }) : []

  const targetRequests = targets.reduce((sum, item) => sum + item.requests, 0)
  const totalRequests = toNumber(source.total_requests) || targetRequests
  const hasShare = targets.some(item => item.share > 0)
  if (!hasShare && totalRequests > 0) {
    targets.forEach(item => {
      item.share = item.requests > 0 ? (item.requests * 100) / totalRequests : 0
    })
  }

  const totalTokens = targets.reduce((sum, item) => sum + routeTargetTotalTokens(item), 0)
  const pickTotal = (totalKey, targetKey) => {
    if (Object.prototype.hasOwnProperty.call(source, totalKey)) return toNumber(source[totalKey])
    return targets.reduce((sum, item) => sum + toNumber(item[targetKey]), 0)
  }
  const totalUncachedInputTokens = pickTotal('total_uncached_input_tokens', 'uncached_input_tokens')
  const totalCachedReadTokens = pickTotal('total_cached_read_tokens', 'cached_read_tokens')
  const totalCacheWriteTokens = pickTotal('total_cache_write_tokens', 'cache_write_tokens')
  const totalOutputTokens = pickTotal('total_output_tokens', 'output_tokens')
  const totalReasoningTokens = pickTotal('total_reasoning_tokens', 'reasoning_tokens')
  const result = {
    route_id: String(source.route_id || ''),
    route_name: String(source.route_name || ''),
    model_key: String(source.model_key || ''),
    since_hour: String(source.since_hour || ''),
    until_hour: String(source.until_hour || ''),
    total_requests: totalRequests,
    total_successes: toNumber(source.total_successes),
    total_failures: toNumber(source.total_failures),
    total_attempts: toNumber(source.total_attempts) || targets.reduce((sum, item) => sum + item.attempts, 0),
    total_attempt_successes: toNumber(source.total_attempt_successes) || targets.reduce((sum, item) => sum + item.attempt_successes, 0),
    total_attempt_failures: toNumber(source.total_attempt_failures) || targets.reduce((sum, item) => sum + item.attempt_failures, 0),
    total_skipped_count: toNumber(source.total_skipped_count) || targets.reduce((sum, item) => sum + item.skipped_count, 0),
    total_fallback_count: toNumber(source.total_fallback_count),
    total_health_skipped_count: toNumber(source.total_health_skipped_count),
    total_uncached_input_tokens: totalUncachedInputTokens,
    total_cached_read_tokens: totalCachedReadTokens,
    total_cache_write_tokens: totalCacheWriteTokens,
    total_output_tokens: totalOutputTokens,
    total_reasoning_tokens: totalReasoningTokens,
    truncated: !!source.truncated,
    total_cost_micro: toNumber(source.total_cost_micro),
    total_tokens: toNumber(source.total_tokens) || totalTokens,
    targets,
  }
  if (!result.total_successes && !result.total_failures && targetRequests > 0) {
    result.total_successes = targets.reduce((sum, item) => sum + item.successes, 0)
    result.total_failures = targets.reduce((sum, item) => sum + item.failures, 0)
  }
  if (!result.total_cost_micro && targets.some(item => item.cost_micro > 0)) {
    result.total_cost_micro = targets.reduce((sum, item) => sum + item.cost_micro, 0)
  }
  return result
}

export function routeTargetTotalTokens (target = {}) {
  return toNumber(target.uncached_input_tokens) +
    toNumber(target.cached_read_tokens) +
    toNumber(target.cache_write_tokens) +
    toNumber(target.output_tokens)
}

export function routeTokenBreakdown (stats = {}) {
  const source = stats && typeof stats === 'object' ? stats : {}
  const targets = Array.isArray(source.targets) ? source.targets : []
  const pickTotal = (totalKey, targetKey) => {
    if (Object.prototype.hasOwnProperty.call(source, totalKey)) return toNumber(source[totalKey])
    return targets.reduce((sum, item) => sum + toNumber(item && item[targetKey]), 0)
  }
  const uncachedInput = pickTotal('total_uncached_input_tokens', 'uncached_input_tokens')
  const cachedRead = pickTotal('total_cached_read_tokens', 'cached_read_tokens')
  const cacheWrite = pickTotal('total_cache_write_tokens', 'cache_write_tokens')
  const output = pickTotal('total_output_tokens', 'output_tokens')
  const reasoning = pickTotal('total_reasoning_tokens', 'reasoning_tokens')
  return {
    uncachedInput,
    cachedRead,
    cacheWrite,
    output,
    reasoning,
    total: uncachedInput + cachedRead + cacheWrite + output,
  }
}

export function formatTrafficPercent (value) {
  const n = toNumber(value)
  if (n <= 0) return '0%'
  const rounded = Math.round(n * 10) / 10
  if (rounded === 0) return '<0.1%'
  return `${rounded}%`
}

export function formatTrafficCount (value) {
  const n = toNumber(value)
  if (Math.abs(n) >= 1000000) return `${(n / 1000000).toFixed(1)}M`
  if (Math.abs(n) >= 10000) return `${(n / 1000).toFixed(1)}k`
  return String(Math.round(n))
}

export function formatTrafficHour (value) {
  const s = String(value || '').trim()
  if (!s) return '-'
  return s.replace('T', ' ').replace(/:00Z$/, ' UTC')
}

export function routeTrafficColor (index) {
  return ROUTE_TRAFFIC_COLORS[Math.abs(Number(index) || 0) % ROUTE_TRAFFIC_COLORS.length]
}

export function buildConfiguredTargetRows (routingModels, modelMap = {}) {
  const rows = (Array.isArray(routingModels) ? routingModels : []).map((item, index) => {
    const source = item && typeof item === 'object' ? item : {}
    const modelId = String(source.ai_model_id || '')
    const meta = modelMap[modelId] || {}
    const weight = toNumber(source.weight) > 0 ? toNumber(source.weight) : 1
    const modelKey = String(meta.model_key || source.model_key || modelId || '-')
    const modelName = String(meta.name || source.name || source.ai_model_name || '')
    const providerId = String(meta.providerId || source.ai_provider_id || '')
    const providerKey = String(meta.providerKey || source.ai_provider_key || '')
    const providerName = String(meta.providerName || source.ai_provider_name || '')
    return {
      key: String(source.id || `${modelId}-${index}`),
      id: String(source.id || ''),
      target_id: String(source.id || ''),
      ai_model_id: modelId,
      ai_model_name: modelName,
      model_key: modelKey,
      model_name: modelName,
      provider_id: providerId,
      provider_key: providerKey,
      provider_name: providerName,
      ai_provider_id: providerId,
      ai_provider_key: providerKey,
      ai_provider_name: providerName,
      priority: toNumber(source.priority),
      weight,
      enabled: source.enabled !== false,
      configured_share: 0,
    }
  })
  const tierWeightTotals = {}
  rows.forEach(row => {
    if (!row.enabled) return
    tierWeightTotals[row.priority] = (tierWeightTotals[row.priority] || 0) + row.weight
  })
  rows.forEach(row => {
    const total = tierWeightTotals[row.priority] || 0
    row.configured_share = row.enabled && total > 0 ? (row.weight * 100) / total : 0
  })
  rows.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority
    if (a.weight !== b.weight) return b.weight - a.weight
    return a.model_key.localeCompare(b.model_key)
  })
  return rows
}

const TRAFFIC_NUMBER_FIELDS = [
  'requests',
  'successes',
  'failures',
  'attempts',
  'attempt_successes',
  'attempt_failures',
  'skipped_count',
  'fallback_count',
  'health_skipped_count',
  'uncached_input_tokens',
  'cached_read_tokens',
  'cache_write_tokens',
  'output_tokens',
  'reasoning_tokens',
  'cost_micro',
  'latency_avg_ms',
  'latency_max_ms',
  'attempt_latency_avg_ms',
  'share',
]

const TRAFFIC_STRING_FIELDS = [
  'currency',
  'last_error_class',
  'last_error_message',
  'health_status',
  'health_reason',
]

function pickTrafficFields (source = {}) {
  const result = {}
  TRAFFIC_NUMBER_FIELDS.forEach(field => {
    result[field] = toNumber(source[field])
  })
  TRAFFIC_STRING_FIELDS.forEach(field => {
    result[field] = source[field] == null ? '' : String(source[field])
  })
  return result
}

export function mergeRouteTrafficRows (configuredRows, stats = {}) {
  const targets = Array.isArray(stats?.targets) ? stats.targets : []
  const statsByTargetId = {}
  targets.forEach(target => {
    if (target && target.target_id) {
      statsByTargetId[target.target_id] = target
    }
  })
  const configuredIds = new Set()
  const rows = (Array.isArray(configuredRows) ? configuredRows : []).map(row => {
    if (row && row.target_id) configuredIds.add(row.target_id)
    if (row && row.id) configuredIds.add(row.id)
    const traffic = statsByTargetId[row.target_id || row.id] || {}
    return {
      ...row,
      ...pickTrafficFields(traffic),
      target_id: row.target_id || row.id || '',
      configured_share: row.configured_share,
      is_history_only: false,
    }
  })
  const historyRows = targets
    .filter(target => target && (target.is_history_only || (target.target_id && !configuredIds.has(target.target_id))))
    .map((target, index) => ({
      key: `history:${target.target_id || target.model_id || index}`,
      id: '',
      target_id: target.target_id || '',
      ai_model_id: target.model_id || '',
      ai_model_name: target.model_name || target.model_key || '',
      model_key: target.model_key || target.model_name || target.model_id || '-',
      model_name: target.model_name || '',
      provider_id: target.provider_id || '',
      provider_key: target.provider_key || '',
      provider_name: target.provider_name || '',
      ai_provider_id: target.provider_id || '',
      ai_provider_key: target.provider_key || '',
      ai_provider_name: target.provider_name || '',
      priority: target.priority,
      weight: target.weight,
      enabled: false,
      configured_share: 0,
      is_history_only: true,
      ...pickTrafficFields(target),
    }))
    .sort((a, b) => (Number(b.requests) || 0) - (Number(a.requests) || 0) || a.model_key.localeCompare(b.model_key))
  return [...rows, ...historyRows]
}
