// Shared formatting/status/action helpers for AI gateway pages.

export const MODEL_ENDPOINT_OPTIONS = [
  { value: 'chat', label: 'chat' },
  { value: 'completions', label: 'completions' },
  { value: 'responses', label: 'responses' },
  { value: 'messages', label: 'messages' },
  { value: 'embeddings', label: 'embeddings' },
  { value: 'images', label: 'images' },
  { value: 'audio', label: 'audio' },
  { value: 'rerank', label: 'rerank' },
]

export const MODEL_TIER_OPTIONS = [
  { value: 'low', label: 'low' },
  { value: 'medium', label: 'medium' },
  { value: 'high', label: 'high' },
]

export const ROUTE_EFFECTIVE_STATUS_META = {
  available: { color: 'green', labelKey: 'aice.aiproxy.effective_status.available' },
  degraded: { color: 'orange', labelKey: 'aice.aiproxy.effective_status.degraded' },
  unavailable: { color: 'red', labelKey: 'aice.aiproxy.effective_status.unavailable' },
}

export const KEY_HEALTH_STATUS_META = {
  active: { color: 'green', labelKey: 'aice.aiproxy.health_status.active' },
  cooldown: { color: 'orange', labelKey: 'aice.aiproxy.health_status.cooldown' },
  invalid: { color: 'red', labelKey: 'aice.aiproxy.health_status.invalid' },
  quota_exhausted: { color: 'red', labelKey: 'aice.aiproxy.health_status.quota_exhausted' },
  disabled: { color: null, labelKey: 'aice.aiproxy.health_status.disabled' },
}

export function effectiveStatusMeta (status) {
  return ROUTE_EFFECTIVE_STATUS_META[String(status || '').toLowerCase()] || null
}

export function keyHealthStatus (row) {
  if (row && row.enabled === false) return 'disabled'
  const status = String(row?.health_status || '').trim().toLowerCase()
  if (status) return status
  if (row?.cooldown_until && new Date(row.cooldown_until).getTime() > Date.now()) return 'cooldown'
  return 'active'
}

export function keyHealthStatusMeta (row) {
  return KEY_HEALTH_STATUS_META[keyHealthStatus(row)] || KEY_HEALTH_STATUS_META.active
}

export function strategyTypeOf (row) {
  return String(row?.strategy?.type || 'priority').trim().toLowerCase() || 'priority'
}

export function unwrapAiproxyActionData (res, key) {
  if (res == null) return {}
  let body = res
  if (Object.prototype.hasOwnProperty.call(res, 'data')) {
    body = res.data
  }
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch (e) {
      return {}
    }
  }
  if (!body || typeof body !== 'object') return {}
  if (key) {
    const candidates = [key, `${key}s`]
    for (const k of candidates) {
      const val = body[k]
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        return val
      }
    }
  }
  return body
}

export function extractAiproxyError (err) {
  if (!err) return ''
  const resp = err.response || {}
  const data = err.data || resp.data || {}
  const payload = data.data || data
  return String(
    payload?.details ||
    payload?.error?.message ||
    payload?.message ||
    err.message ||
    '',
  )
}

function toFiniteNumber (value) {
  if (value === '' || value == null) return NaN
  const n = Number(value)
  return Number.isFinite(n) ? n : NaN
}

// Backend prices are integer micros per million tokens (or per request).
export function toMicros (value) {
  const n = toFiniteNumber(value)
  if (!Number.isFinite(n) || n < 0) return NaN
  return Math.round(n * 1000000)
}

export function fromMicros (micros) {
  const n = Number(micros || 0)
  if (!Number.isFinite(n)) return 0
  return n / 1000000
}

export function formatMicros (micros, currency = '') {
  const value = fromMicros(micros)
  const text = Number.isInteger(value) ? String(value) : String(Number(value.toFixed(6)))
  return currency ? `${text} ${currency}` : text
}

// Converts the UI form (amounts in currency units, e.g. USD per 1M tokens)
// into the backend pricing payload (integer micros).
export function pricingFromForm (form = {}) {
  const out = {
    version: 1,
    currency: String(form.currency || 'USD').trim().toUpperCase(),
  }
  const fields = [
    'input_per_million_micros',
    'output_per_million_micros',
    'cache_read_per_million_micros',
    'cache_write_per_million_micros',
    'reasoning_per_million_micros',
    'per_request_micros',
  ]
  let hasValue = false
  fields.forEach(field => {
    const n = toFiniteNumber(form[field])
    if (n > 0) {
      const micros = toMicros(n)
      if (Number.isFinite(micros)) {
        out[field] = micros
        hasValue = true
      }
    }
  })
  if (!hasValue) return null
  return out
}

// Converts backend pricing micros into the UI form currency amounts.
export function pricingToForm (pricing = {}) {
  const p = pricing || {}
  const fields = [
    'input_per_million_micros',
    'output_per_million_micros',
    'cache_read_per_million_micros',
    'cache_write_per_million_micros',
    'reasoning_per_million_micros',
    'per_request_micros',
  ]
  const form = { currency: p.currency || 'USD' }
  let hasValue = false
  fields.forEach(field => {
    if (p[field] > 0) {
      form[field] = fromMicros(p[field])
      hasValue = true
    } else {
      form[field] = undefined
    }
  })
  form.configured = hasValue
  return form
}

export function formatLimitsSummary (limits) {
  const l = limits || {}
  const parts = []
  if (l.max_tokens_per_request) parts.push(`tokens:${l.max_tokens_per_request}`)
  if (l.requests_per_minute) parts.push(`rpm:${l.requests_per_minute}`)
  if (l.tokens_per_minute) parts.push(`tpm:${l.tokens_per_minute}`)
  if (l.quota && l.quota.amount) {
    parts.push(`quota:${formatQuotaAmount(l.quota.unit, l.quota.amount)} ${l.quota.unit}/${l.quota.window}`)
  }
  return parts.length ? parts.join(', ') : '-'
}

export function quotaPercent (used, amount) {
  const a = Number(amount || 0)
  if (!(a > 0)) return 0
  const pct = (Number(used || 0) / a) * 100
  if (!Number.isFinite(pct)) return 0
  return Math.max(0, Math.min(100, pct))
}

function resolveCacheHitRate (row) {
  if (!row) return null
  const cachedRaw = row.cached_read_tokens != null ? row.cached_read_tokens : row.cache_read_tokens
  const cacheWriteRaw = row.cache_write_tokens != null ? row.cache_write_tokens : row.cache_creation_tokens
  const cached = toFiniteNumber(cachedRaw)
  const cacheWrite = toFiniteNumber(cacheWriteRaw)
  const safeCached = Number.isFinite(cached) ? cached : 0
  const safeCacheWrite = Number.isFinite(cacheWrite) ? cacheWrite : 0
  let uncached = toFiniteNumber(row.uncached_input_tokens)
  if (!Number.isFinite(uncached)) {
    const input = toFiniteNumber(row.input_tokens)
    uncached = Number.isFinite(input) ? input - safeCached - safeCacheWrite : 0
  }
  if (!Number.isFinite(uncached) || uncached < 0) uncached = 0
  let cacheable = toFiniteNumber(row.total_input_tokens)
  if (!(cacheable > 0)) {
    cacheable = uncached + safeCached + safeCacheWrite
  }
  if (!(cacheable > 0)) return null
  let rate = toFiniteNumber(row.cache_hit_rate)
  if (!Number.isFinite(rate)) {
    rate = safeCached / cacheable
  }
  rate = Math.max(0, Math.min(1, rate))
  return {
    cached: safeCached,
    uncached,
    cacheWrite: safeCacheWrite,
    cacheable,
    rate,
  }
}

export function cacheHitRateBreakdown (row) {
  const info = resolveCacheHitRate(row)
  if (!info) return null
  return {
    cached: info.cached,
    cacheable: info.cacheable,
    uncached: info.uncached,
    cacheWrite: info.cacheWrite,
    rate: info.rate,
  }
}

export function cacheHitRatePercent (row) {
  const info = resolveCacheHitRate(row)
  if (!info) return null
  return Math.round(info.rate * 10000) / 100
}

export function formatCacheHitRate (row) {
  const info = resolveCacheHitRate(row)
  if (!info) return null
  const percent = Math.max(0, Math.min(100, info.rate * 100))
  if (percent >= 100) return '100%'
  return `${(Math.floor(percent * 10) / 10).toFixed(1)}%`
}

export const SPEED_MIN_OUTPUT_TOKENS = 100
export const SPEED_MIN_GENERATION_MS = 100
export const SPEED_MAX_TPS = 10000

function isRequestSuccess (row) {
  if (!row) return false
  const status = row.status == null ? '' : String(row.status).trim().toLowerCase()
  if (status) return status === 'success'
  if (row.success != null) return row.success === true || row.success === 'true'
  const code = toFiniteNumber(row.http_status != null ? row.http_status : row.status_code)
  return Number.isFinite(code) && code >= 200 && code < 300
}

export function requestGenerationMs (row) {
  if (!row || row.stream !== true) return null
  const latency = toFiniteNumber(row.latency_ms)
  const ttft = toFiniteNumber(row.ttft_ms)
  if (!Number.isFinite(latency) || latency <= 0) return null
  if (!Number.isFinite(ttft) || ttft <= 0) return null
  const generation = latency - ttft
  return generation > 0 ? generation : null
}

export function outputSpeedUnavailableReason (row) {
  if (!isRequestSuccess(row)) return 'not_success'
  if (!row || row.stream !== true) return 'non_stream'
  const ttft = toFiniteNumber(row && row.ttft_ms)
  if (!Number.isFinite(ttft) || ttft <= 0) return 'no_ttft'
  const output = toFiniteNumber(row && row.output_tokens)
  if (!Number.isFinite(output) || output < SPEED_MIN_OUTPUT_TOKENS) return 'too_few_tokens'
  const generation = requestGenerationMs(row)
  if (generation == null || generation < SPEED_MIN_GENERATION_MS) return 'generation_too_short'
  if (output * 1000 > SPEED_MAX_TPS * generation) return 'too_fast'
  return null
}

export function outputTokensPerSecond (row) {
  if (outputSpeedUnavailableReason(row)) return null
  const output = toFiniteNumber(row && row.output_tokens)
  const generation = requestGenerationMs(row)
  if (!Number.isFinite(output) || !Number.isFinite(generation) || generation <= 0) return null
  const tps = output / (generation / 1000)
  return Number.isFinite(tps) && tps > 0 ? tps : null
}

export function formatTokensPerSecond (tps) {
  const value = toFiniteNumber(tps)
  if (!Number.isFinite(value) || value <= 0) return null
  return value >= 1 ? String(Math.round(value)) : value.toFixed(1)
}

export function formatOutputTokensPerSecond (row) {
  const text = formatTokensPerSecond(outputTokensPerSecond(row))
  return text == null ? null : `${text} tok/s`
}

export function formatTtft (row) {
  if (!row || row.stream !== true) return null
  const ttft = toFiniteNumber(row && row.ttft_ms)
  if (!Number.isFinite(ttft) || ttft <= 0) return null
  return `${Math.round(ttft)}ms`
}

export function parseJsonSafe (value) {
  if (value == null || value === '') return null
  if (typeof value === 'object') return value
  try {
    return JSON.parse(value)
  } catch (e) {
    return null
  }
}

export const HEALTH_EVENT_TYPES = [
  'cooldown_started',
  'cooldown_extended',
  'cooldown_expired',
  'failure_threshold_reached',
  'recovered',
  'invalid_credentials',
  'quota_exhausted',
  'disabled',
  'circuit_open',
]

export const REASON_CLASSES = [
  'auth',
  'rate_limit',
  'quota',
  'timeout',
  'server',
  'client',
  'decision',
  'internal',
  'invalid_output',
  'success',
  'manual',
]

export const HEALTH_EVENT_COLORS = {
  cooldown_started: 'orange',
  cooldown_extended: 'orange',
  cooldown_expired: null,
  failure_threshold_reached: 'gold',
  recovered: 'green',
  invalid_credentials: 'red',
  quota_exhausted: 'red',
  disabled: null,
  circuit_open: 'volcano',
}

const OBSERVABILITY_ENUM_LABEL_KEYS = {
  status: {
    success: 'aice.aiproxy.observability.status_success',
    degraded: 'aice.aiproxy.observability.status_degraded',
    failure: 'aice.aiproxy.observability.status_failure',
    skipped: 'aice.aiproxy.observability.status_skipped',
  },
  scopeType: {
    key: 'aice.aiproxy.observability.scope_type.key',
    provider: 'aice.aiproxy.observability.scope_type.provider',
    model: 'aice.aiproxy.observability.scope_type.model',
    route: 'aice.aiproxy.observability.scope_type.route',
    route_target: 'aice.aiproxy.observability.scope_type.route_target',
    route_strategy: 'aice.aiproxy.observability.scope_type.route_strategy',
  },
  eventType: {
    cooldown_started: 'aice.aiproxy.observability.event_type.cooldown_started',
    cooldown_extended: 'aice.aiproxy.observability.event_type.cooldown_extended',
    cooldown_expired: 'aice.aiproxy.observability.event_type.cooldown_expired',
    failure_threshold_reached: 'aice.aiproxy.observability.event_type.failure_threshold_reached',
    recovered: 'aice.aiproxy.observability.event_type.recovered',
    invalid_credentials: 'aice.aiproxy.observability.event_type.invalid_credentials',
    quota_exhausted: 'aice.aiproxy.observability.event_type.quota_exhausted',
    disabled: 'aice.aiproxy.observability.event_type.disabled',
    circuit_open: 'aice.aiproxy.observability.event_type.circuit_open',
  },
  reasonClass: {
    auth: 'aice.aiproxy.observability.reason_class.auth',
    rate_limit: 'aice.aiproxy.observability.reason_class.rate_limit',
    quota: 'aice.aiproxy.observability.reason_class.quota',
    timeout: 'aice.aiproxy.observability.reason_class.timeout',
    server: 'aice.aiproxy.observability.reason_class.server',
    client: 'aice.aiproxy.observability.reason_class.client',
    decision: 'aice.aiproxy.observability.reason_class.decision',
    internal: 'aice.aiproxy.observability.reason_class.internal',
    invalid_output: 'aice.aiproxy.observability.reason_class.invalid_output',
    success: 'aice.aiproxy.observability.reason_class.success',
    manual: 'aice.aiproxy.observability.reason_class.manual',
    model_disabled: 'aice.aiproxy.observability.reason_class.model_disabled',
    model_enabled: 'aice.aiproxy.observability.reason_class.model_enabled',
    provider_disabled: 'aice.aiproxy.observability.reason_class.provider_disabled',
    provider_enabled: 'aice.aiproxy.observability.reason_class.provider_enabled',
    route_disabled: 'aice.aiproxy.observability.reason_class.route_disabled',
    route_enabled: 'aice.aiproxy.observability.reason_class.route_enabled',
    routing_target_disabled: 'aice.aiproxy.observability.reason_class.routing_target_disabled',
    routing_target_enabled: 'aice.aiproxy.observability.reason_class.routing_target_enabled',
    key_disabled: 'aice.aiproxy.observability.reason_class.key_disabled',
    key_enabled: 'aice.aiproxy.observability.reason_class.key_enabled',
  },
  usageSource: {
    upstream: 'aice.aiproxy.observability.usage_source.upstream',
    missing: 'aice.aiproxy.observability.usage_source.missing',
  },
  forwardMode: {
    direct: 'aice.aiproxy.observability.forward_mode.direct',
    translated: 'aice.aiproxy.observability.forward_mode.translated',
  },
  errorClass: {
    auth: 'aice.aiproxy.observability.error_class.auth',
    rate_limit: 'aice.aiproxy.observability.error_class.rate_limit',
    quota: 'aice.aiproxy.observability.error_class.quota',
    timeout: 'aice.aiproxy.observability.error_class.timeout',
    network_error: 'aice.aiproxy.observability.error_class.network_error',
    server: 'aice.aiproxy.observability.error_class.server',
    client: 'aice.aiproxy.observability.error_class.client',
    request_error: 'aice.aiproxy.observability.error_class.request_error',
    upstream: 'aice.aiproxy.observability.error_class.upstream',
    credential_cooldown: 'aice.aiproxy.observability.error_class.credential_cooldown',
    credential_invalid: 'aice.aiproxy.observability.error_class.credential_invalid',
    credential_quota_exhausted: 'aice.aiproxy.observability.error_class.credential_quota_exhausted',
    credential_disabled: 'aice.aiproxy.observability.error_class.credential_disabled',
    credential_model_restricted: 'aice.aiproxy.observability.error_class.credential_model_restricted',
    credential_unavailable: 'aice.aiproxy.observability.error_class.credential_unavailable',
    provider_disabled: 'aice.aiproxy.observability.error_class.provider_disabled',
    provider_unavailable: 'aice.aiproxy.observability.error_class.provider_unavailable',
    provider_not_allowed: 'aice.aiproxy.observability.error_class.provider_not_allowed',
    provider_config_invalid: 'aice.aiproxy.observability.error_class.provider_config_invalid',
    model_disabled: 'aice.aiproxy.observability.error_class.model_disabled',
    model_unavailable: 'aice.aiproxy.observability.error_class.model_unavailable',
    model_key_missing: 'aice.aiproxy.observability.error_class.model_key_missing',
    model_provider_mismatch: 'aice.aiproxy.observability.error_class.model_provider_mismatch',
    endpoint_not_supported: 'aice.aiproxy.observability.error_class.endpoint_not_supported',
    target_invalid: 'aice.aiproxy.observability.error_class.target_invalid',
  },
  stage: {
    business: 'aice.aiproxy.observability.stage.business',
    decision: 'aice.aiproxy.observability.stage.decision',
    resolve: 'aice.aiproxy.observability.stage.resolve',
  },
  decisionOutcome: {
    success: 'aice.aiproxy.observability.decision_outcome.success',
    error: 'aice.aiproxy.observability.decision_outcome.error',
  },
  fallbackReason: {
    stream_started_no_fallback: 'aice.aiproxy.observability.fallback_reason.stream_started_no_fallback',
  },
}

export function observabilityEnumLabel (vm, group, value, fallback = '-') {
  const raw = String(value == null ? '' : value).trim()
  if (!raw) return fallback
  const key = OBSERVABILITY_ENUM_LABEL_KEYS[group]?.[raw]
  if (!key) return raw
  if (vm && typeof vm.$te === 'function' && !vm.$te(key)) return raw
  if (vm && typeof vm.$t === 'function') return vm.$t(key)
  return key
}

export function requestStatusLabel (value, vm) {
  return observabilityEnumLabel(vm, 'status', value, '-')
}

export function scopeTypeLabel (value, vm) {
  return observabilityEnumLabel(vm, 'scopeType', value, '-')
}

export function healthEventTypeLabel (value, vm) {
  return observabilityEnumLabel(vm, 'eventType', value, '-')
}

export function reasonClassLabel (value, vm) {
  return observabilityEnumLabel(vm, 'reasonClass', value, '-')
}

export function usageSourceLabel (value, vm) {
  return observabilityEnumLabel(vm, 'usageSource', value, '-')
}

export function attemptStageLabel (value, vm) {
  return observabilityEnumLabel(vm, 'stage', value, '-')
}

export function errorClassLabel (value, vm) {
  return observabilityEnumLabel(vm, 'errorClass', value, '-')
}

export function fallbackReasonLabel (value, vm) {
  return observabilityEnumLabel(vm, 'fallbackReason', value, '-')
}

export function forwardModeLabel (value, vm) {
  return observabilityEnumLabel(vm, 'forwardMode', value, '-')
}

const FORWARD_ADAPTER_LABELS = {
  openai_to_anthropic: 'OpenAI Chat → Anthropic Messages',
  openai_to_gemini: 'OpenAI Chat → Gemini',
  messages_to_openai_chat: 'Anthropic Messages → OpenAI Chat',
  responses_to_anthropic: 'OpenAI Responses → Anthropic Messages',
  responses_to_chat: 'OpenAI Responses → OpenAI Chat',
  responses_to_gemini: 'OpenAI Responses → Gemini',
}

export function forwardAdapterLabel (value) {
  const raw = String(value == null ? '' : value).trim()
  if (!raw) return '-'
  return FORWARD_ADAPTER_LABELS[raw] || raw
}

export function decisionOutcomeLabel (value, vm) {
  return observabilityEnumLabel(vm, 'decisionOutcome', value, '-')
}

export function healthEventColor (eventType) {
  if (Object.prototype.hasOwnProperty.call(HEALTH_EVENT_COLORS, eventType)) {
    return HEALTH_EVENT_COLORS[eventType]
  }
  return 'blue'
}

export function strategySummary (row) {
  const strategy = row?.strategy || {}
  const type = strategyTypeOf(row)
  if (type === 'decision') {
    return `decision:${strategy.model_id || '-'}`
  }
  return 'priority'
}

export const VIRTUAL_KEY_STATUS_META = {
  active: { color: 'green', labelKey: 'aice.aiproxy.virtual_key_status.active' },
  disabled: { color: null, labelKey: 'aice.aiproxy.virtual_key_status.disabled' },
  expired: { color: 'orange', labelKey: 'aice.aiproxy.virtual_key_status.expired' },
  revoked: { color: 'red', labelKey: 'aice.aiproxy.virtual_key_status.revoked' },
}

export function virtualKeyLifecycleStatus (row, nowMs = Date.now()) {
  if (!row) return 'disabled'
  if (row.revoked_at) return 'revoked'
  if (row.expires_at && new Date(row.expires_at).getTime() <= nowMs) return 'expired'
  if (row.enabled === false) return 'disabled'
  return 'active'
}

export function virtualKeyStatusMeta (row, nowMs = Date.now()) {
  const status = virtualKeyLifecycleStatus(row, nowMs)
  return {
    status,
    ...(VIRTUAL_KEY_STATUS_META[status] || VIRTUAL_KEY_STATUS_META.disabled),
  }
}

export function formatQuotaAmount (unit, amount) {
  const n = Number(amount || 0)
  if (!Number.isFinite(n)) return '0'
  if (String(unit || '').toLowerCase() === 'cost') {
    const value = fromMicros(n)
    return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(6)))
  }
  return String(Math.round(n))
}

export const CREDENTIAL_SOURCE_LABEL_KEYS = {
  manual: 'aice.aiproxy.credential_source.manual',
  provider_create: 'aice.aiproxy.credential_source.provider_create',
}

export function credentialSourceLabel (value, vm) {
  const raw = String(value || '').trim().toLowerCase() || 'manual'
  const key = CREDENTIAL_SOURCE_LABEL_KEYS[raw]
  if (!key) return '-'
  if (vm && typeof vm.$t === 'function') return vm.$t(key)
  return key
}

export const MODEL_SOURCE_LABEL_KEYS = {
  manual: 'aice.aiproxy.model_source.manual',
  catalog: 'aice.aiproxy.model_source.catalog',
  upstream: 'aice.aiproxy.model_source.upstream',
}

export function modelSourceLabel (value, vm) {
  const raw = String(value || '').trim().toLowerCase()
  if (!raw) return '-'
  const key = MODEL_SOURCE_LABEL_KEYS[raw]
  if (!key) return '-'
  if (vm && typeof vm.$t === 'function') return vm.$t(key)
  return key
}

export const INPUT_MODALITY_LABEL_KEYS = {
  text: 'aice.aiproxy.modality.text',
  image: 'aice.aiproxy.modality.image',
  audio: 'aice.aiproxy.modality.audio',
  video: 'aice.aiproxy.modality.video',
  file: 'aice.aiproxy.modality.file',
}

export function modelModalitiesLabel (modalities, vm) {
  const list = Array.isArray(modalities) ? modalities : []
  const labels = []
  list.forEach(item => {
    const key = INPUT_MODALITY_LABEL_KEYS[String(item || '').trim().toLowerCase()]
    if (!key) return
    const label = vm && typeof vm.$t === 'function' ? vm.$t(key) : key
    if (!labels.includes(label)) labels.push(label)
  })
  return labels.length ? labels.join(', ') : '-'
}

export function defaultModelEndpoints (category) {
  const cat = String(category || '').trim().toLowerCase()
  if (cat === 'embedding') return ['embeddings']
  if (cat === 'reranker') return ['rerank']
  if (cat === 'image') return ['images']
  if (cat === 'speech_to_text' || cat === 'text_to_speech') return ['audio']
  return ['chat', 'completions', 'responses', 'messages']
}

export const CONTEXT_WINDOW_PRESETS = [
  { value: 4096, label: '4K (4,096)' },
  { value: 8192, label: '8K (8,192)' },
  { value: 16384, label: '16K (16,384)' },
  { value: 32768, label: '32K (32,768)' },
  { value: 65536, label: '64K (65,536)' },
  { value: 128000, label: '128K (128,000)' },
  { value: 200000, label: '200K (200,000)' },
  { value: 262144, label: '256K (262,144)' },
  { value: 400000, label: '400K (400,000)' },
  { value: 1000000, label: '1M (1,000,000)' },
  { value: 2000000, label: '2M (2,000,000)' },
]

export function isContextWindowPreset (value) {
  const n = Number(value)
  return Number.isFinite(n) && CONTEXT_WINDOW_PRESETS.some(item => item.value === n)
}

function formatIntegerTokens (value) {
  return String(Math.floor(Number(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export function formatContextWindow (value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return '-'
  const preset = CONTEXT_WINDOW_PRESETS.find(item => item.value === Math.floor(n))
  if (preset) return preset.label
  return formatIntegerTokens(n)
}

export function requestPathLabel (row) {
  return String(row?.path || row?.endpoint || row?.source || '').trim() || '-'
}

export function requestMethodLabel (row) {
  const method = String(row?.method || '').trim().toUpperCase()
  if (method) return method
  // Historical request logs stored only path; logged AI endpoints are POST.
  return requestPathLabel(row) === '-' ? '-' : 'POST'
}

export function httpRequestLabel (row) {
  const method = requestMethodLabel(row)
  const path = requestPathLabel(row)
  if (path === '-') return method
  return method === '-' ? path : `${method} ${path}`
}

export function requestTargetLabel (row) {
  if (!row) return '-'
  const model = String(row.model_key || row.model_name || row.model_id || '').trim()
  const provider = String(row.provider_key || row.provider_name || row.provider_id || '').trim()
  if (model && provider && provider !== model) return `${model} (${provider})`
  if (model) return model
  if (provider) return provider
  return String(row.target_id || '').trim() || '-'
}

export function attemptTargetLabel (item) {
  if (!item) return ''
  const model = String(item.model_key || item.model_name || item.model_id || '').trim()
  const provider = String(item.provider_key || item.provider_name || item.provider_id || '').trim()
  if (model && provider && provider !== model) return `${model} (${provider})`
  if (model) return model
  if (provider) return provider
  return String(item.target_id || '').trim()
}

export function requestFallbackTargetLabel (item) {
  if (!item) return ''
  return [
    item.next_model_key || item.next_model_id || '',
    item.next_provider_key || item.next_provider_id || '',
    item.next_credential_name || item.next_credential_id || '',
  ].map(v => String(v || '').trim()).filter(Boolean).join(' · ')
}
