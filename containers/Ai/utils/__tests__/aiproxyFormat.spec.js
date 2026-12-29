import {
  CONTEXT_WINDOW_PRESETS,
  attemptTargetLabel,
  cacheHitRateBreakdown,
  cacheHitRatePercent,
  errorClassLabel,
  fallbackReasonLabel,
  formatCacheHitRate,
  formatContextWindow,
  formatOutputTokensPerSecond,
  formatTokensPerSecond,
  formatTtft,
  forwardAdapterLabel,
  forwardModeLabel,
  httpRequestLabel,
  isContextWindowPreset,
  outputSpeedUnavailableReason,
  outputTokensPerSecond,
  requestGenerationMs,
  requestMethodLabel,
  requestPathLabel,
  effectiveStatusMeta,
  extractAiproxyError,
  formatLimitsSummary,
  formatMicros,
  formatQuotaAmount,
  fromMicros,
  healthEventColor,
  healthEventTypeLabel,
  requestFallbackTargetLabel,
  reasonClassLabel,
  requestStatusLabel,
  requestTargetLabel,
  scopeTypeLabel,
  keyHealthStatus,
  keyHealthStatusMeta,
  parseJsonSafe,
  pricingFromForm,
  pricingToForm,
  quotaPercent,
  strategyTypeOf,
  toMicros,
  unwrapAiproxyActionData,
  virtualKeyLifecycleStatus,
  virtualKeyStatusMeta,
} from '../aiproxyFormat'

describe('aiproxyFormat', () => {
  it('converts prices between currency units and micros', () => {
    expect(toMicros(1.5)).toBe(1500000)
    expect(toMicros(0.000001)).toBe(1)
    expect(Number.isNaN(toMicros(-1))).toBe(true)
    expect(fromMicros(2500000)).toBe(2.5)
    expect(formatMicros(2500000, 'USD')).toBe('2.5 USD')
  })

  it('builds and parses typed pricing payloads', () => {
    expect(pricingFromForm({ currency: 'usd' })).toBeNull()
    const pricing = pricingFromForm({
      currency: 'usd',
      input_per_million_micros: 1,
      cache_read_per_million_micros: 0.5,
    })
    expect(pricing).toEqual({
      version: 1,
      currency: 'USD',
      input_per_million_micros: 1000000,
      cache_read_per_million_micros: 500000,
    })
    const form = pricingToForm(pricing)
    expect(form.currency).toBe('USD')
    expect(form.configured).toBe(true)
    expect(form.input_per_million_micros).toBe(1)
    expect(form.cache_read_per_million_micros).toBe(0.5)
  })

  it('unwraps action responses with singular/plural wrappers', () => {
    expect(unwrapAiproxyActionData({ data: { ai_virtual_key: { id: 'v1' } } }, 'ai_virtual_key')).toEqual({ id: 'v1' })
    expect(unwrapAiproxyActionData({ data: { ai_routings: { route_id: 'r1' } } }, 'ai_routing')).toEqual({ route_id: 'r1' })
    expect(unwrapAiproxyActionData({ data: { ok: true } }, 'ai_routing')).toEqual({ ok: true })
  })

  it('extracts error messages from onecloud and axios payloads', () => {
    expect(extractAiproxyError({ data: { details: 'conflict route' } })).toBe('conflict route')
    expect(extractAiproxyError({ response: { data: { error: { message: 'bad request' } } } })).toBe('bad request')
    expect(extractAiproxyError({ message: 'network error' })).toBe('network error')
  })

  it('maps statuses and key health', () => {
    expect(effectiveStatusMeta('available').color).toBe('green')
    expect(effectiveStatusMeta('degraded').color).toBe('orange')
    expect(effectiveStatusMeta('unknown')).toBeNull()
    expect(keyHealthStatus({ health_status: 'cooldown' })).toBe('cooldown')
    expect(keyHealthStatus({ enabled: false })).toBe('disabled')
    expect(keyHealthStatus({})).toBe('active')
    expect(keyHealthStatusMeta({ health_status: 'quota_exhausted' }).color).toBe('red')
    expect(strategyTypeOf({ strategy: { type: 'decision' } })).toBe('decision')
    expect(strategyTypeOf({ router_enabled: true })).toBe('priority')
    expect(strategyTypeOf({})).toBe('priority')
  })

  it('formats limits, quota progress and cache hit rate', () => {
    expect(formatLimitsSummary({ max_tokens_per_request: 100, requests_per_minute: 5 })).toBe('tokens:100, rpm:5')
    expect(formatLimitsSummary({ quota: { amount: 10, unit: 'tokens', window: 'day' } })).toBe('quota:10 tokens/day')
    expect(formatLimitsSummary(null)).toBe('-')
    expect(quotaPercent(3, 10)).toBe(30)
    expect(quotaPercent(20, 10)).toBe(100)
    expect(quotaPercent(1, 0)).toBe(0)
    expect(cacheHitRatePercent({ cached_read_tokens: 4, uncached_input_tokens: 6, cache_write_tokens: 0 })).toBe(40)
    expect(cacheHitRatePercent({ cached_read_tokens: 0, uncached_input_tokens: 0 })).toBeNull()
    expect(parseJsonSafe('{"a":1}')).toEqual({ a: 1 })
    expect(parseJsonSafe('not-json')).toBeNull()
  })

  it('formats context window presets with exact token values', () => {
    expect(CONTEXT_WINDOW_PRESETS.find(item => item.value === 8192).label).toBe('8K (8,192)')
    expect(CONTEXT_WINDOW_PRESETS.find(item => item.value === 128000).label).toBe('128K (128,000)')
    expect(CONTEXT_WINDOW_PRESETS.find(item => item.value === 1000000).label).toBe('1M (1,000,000)')
    expect(formatContextWindow(8192)).toBe('8K (8,192)')
    expect(formatContextWindow(128000)).toBe('128K (128,000)')
    expect(formatContextWindow(1000000)).toBe('1M (1,000,000)')
    expect(formatContextWindow(131072)).toBe('131,072')
    expect(formatContextWindow(0)).toBe('-')
    expect(isContextWindowPreset(32768)).toBe(true)
    expect(isContextWindowPreset(131072)).toBe(false)
  })

  it('formats request method and path with historical POST fallback', () => {
    expect(requestMethodLabel({ method: 'post', path: '/v1/chat/completions' })).toBe('POST')
    expect(requestMethodLabel({ path: '/v1/chat/completions' })).toBe('POST')
    expect(requestMethodLabel({})).toBe('-')
    expect(requestPathLabel({ path: '/v1/chat/completions' })).toBe('/v1/chat/completions')
    expect(requestPathLabel({ endpoint: '/v1/embeddings' })).toBe('/v1/embeddings')
    expect(httpRequestLabel({ method: 'get', path: '/v1/responses/r1' })).toBe('GET /v1/responses/r1')
    expect(httpRequestLabel({ path: '/v1/chat/completions' })).toBe('POST /v1/chat/completions')
    expect(httpRequestLabel({})).toBe('-')
  })

  it('formats request targets with readable model/provider labels', () => {
    expect(requestTargetLabel({
      target_id: 'target-uuid',
      model_key: 'moonshot-v1-128k',
      provider_key: 'moonshot',
    })).toBe('moonshot-v1-128k (moonshot)')
    expect(requestTargetLabel({ target_id: 'target-uuid', model_id: 'model-1' })).toBe('model-1')
    expect(requestTargetLabel({ target_id: 'target-uuid' })).toBe('target-uuid')
    expect(requestTargetLabel(null)).toBe('-')

    expect(attemptTargetLabel({
      target_id: 'target-uuid',
      model_key: 'qwen',
      provider_key: 'vllm',
    })).toBe('qwen (vllm)')
    expect(attemptTargetLabel({ target_id: 'target-uuid' })).toBe('target-uuid')
    expect(requestFallbackTargetLabel({
      next_target_id: 'next-target-uuid',
      next_model_key: 'Qwen3-0.6B',
      next_provider_key: 'vllm',
      next_credential_name: 'qwen-main',
    })).toBe('Qwen3-0.6B · vllm · qwen-main')
    expect(requestFallbackTargetLabel({ next_target_id: 'only-target-id' })).toBe('')
  })
})

describe('request performance metrics', () => {
  const baseRow = {
    status: 'success',
    stream: true,
    output_tokens: 500,
    latency_ms: 3000,
    ttft_ms: 500,
    uncached_input_tokens: 1000,
    cached_read_tokens: 4000,
    cache_write_tokens: 1000,
  }

  it('calculates cache hit rate with one decimal floor formatting', () => {
    expect(cacheHitRateBreakdown(baseRow)).toEqual({
      cached: 4000,
      cacheable: 6000,
      uncached: 1000,
      cacheWrite: 1000,
      rate: 4000 / 6000,
    })
    expect(formatCacheHitRate(baseRow)).toBe('66.6%')
    expect(formatCacheHitRate({ cached_read_tokens: 9996, uncached_input_tokens: 4 })).toBe('99.9%')
    expect(formatCacheHitRate({ cached_read_tokens: 10, uncached_input_tokens: 0 })).toBe('100%')
    expect(formatCacheHitRate({ cached_read_tokens: 0, uncached_input_tokens: 0 })).toBeNull()
    expect(formatCacheHitRate({ cache_read_tokens: 3, input_tokens: 10, cache_creation_tokens: 0 })).toBe('30.0%')
    expect(formatCacheHitRate({
      cached_read_tokens: 137984,
      uncached_input_tokens: 193,
      total_input_tokens: 138177,
      cache_hit_rate: 137984 / 138177,
    })).toBe('99.8%')
    expect(formatCacheHitRate({
      cached_read_tokens: 990,
      uncached_input_tokens: 10,
      total_input_tokens: 1000,
      cache_hit_rate: 0.99,
    })).toBe('99.0%')
  })

  it('calculates output speed only for eligible successful requests', () => {
    expect(requestGenerationMs(baseRow)).toBe(2500)
    expect(outputTokensPerSecond(baseRow)).toBe(200)
    expect(formatTokensPerSecond(200)).toBe('200')
    expect(formatTokensPerSecond(0.5)).toBe('0.5')
    expect(formatOutputTokensPerSecond(baseRow)).toBe('200 tok/s')
    expect(outputSpeedUnavailableReason(baseRow)).toBeNull()

    expect(outputSpeedUnavailableReason({ ...baseRow, status: 'failure' })).toBe('not_success')
    expect(outputSpeedUnavailableReason({ ...baseRow, stream: false })).toBe('non_stream')
    expect(outputSpeedUnavailableReason({ ...baseRow, ttft_ms: 0 })).toBe('no_ttft')
    expect(outputSpeedUnavailableReason({ ...baseRow, output_tokens: 99 })).toBe('too_few_tokens')
    expect(outputSpeedUnavailableReason({ ...baseRow, latency_ms: 550, ttft_ms: 500 })).toBe('generation_too_short')
    expect(outputSpeedUnavailableReason({ ...baseRow, output_tokens: 3000, latency_ms: 700, ttft_ms: 500 })).toBe('too_fast')
    expect(outputTokensPerSecond({ ...baseRow, output_tokens: 99 })).toBeNull()
    expect(outputTokensPerSecond({ ...baseRow, stream: false })).toBeNull()
    expect(formatOutputTokensPerSecond({ ...baseRow, status: 'failure' })).toBeNull()
  })

  it('formats ttft and generation time safely', () => {
    expect(formatTtft(baseRow)).toBe('500ms')
    expect(formatTtft({ ...baseRow, stream: false })).toBeNull()
    expect(formatTtft({ ttft_ms: 0 })).toBeNull()
    expect(formatTtft({})).toBeNull()
    expect(requestGenerationMs({ ...baseRow, stream: false })).toBeNull()
    expect(requestGenerationMs({ ...baseRow, ttft_ms: 3000 })).toBeNull()
    expect(requestGenerationMs({ ...baseRow, latency_ms: 0 })).toBeNull()
  })
})

describe('virtual key status/quota formatting', () => {
  const now = new Date('2027-01-01T00:00:00Z').getTime()

  it('derives lifecycle status by revocation, expiry and enabled flag', () => {
    expect(virtualKeyLifecycleStatus({ enabled: true, expires_at: '2027-01-02T00:00:00Z' }, now)).toBe('active')
    expect(virtualKeyLifecycleStatus({ enabled: false }, now)).toBe('disabled')
    expect(virtualKeyLifecycleStatus({ enabled: true, expires_at: '2026-12-31T00:00:00Z' }, now)).toBe('expired')
    expect(virtualKeyLifecycleStatus({ enabled: true, revoked_at: '2026-12-31T00:00:00Z' }, now)).toBe('revoked')
    expect(virtualKeyStatusMeta({ enabled: true }, now).status).toBe('active')
  })

  it('formats quota amounts for cost micros and tokens', () => {
    expect(formatQuotaAmount('cost', 1500000)).toBe('1.5')
    expect(formatQuotaAmount('tokens', 1234)).toBe('1234')
  })

  it('uses readable default tags instead of invalid default color values', () => {
    expect(healthEventColor('disabled')).toBeNull()
    expect(healthEventColor('cooldown_expired')).toBeNull()
    expect(healthEventColor('recovered')).toBe('green')
    expect(healthEventColor('custom_event')).toBe('blue')
    expect(keyHealthStatusMeta({ enabled: false }).color).toBeNull()
    expect(virtualKeyStatusMeta({ enabled: false }, now).color).toBeNull()
  })
})

describe('observability enum labels', () => {
  const vm = {
    $te: key => [
      'aice.aiproxy.observability.status_success',
      'aice.aiproxy.observability.status_degraded',
      'aice.aiproxy.observability.fallback_reason.stream_started_no_fallback',
      'aice.aiproxy.observability.scope_type.route_strategy',
      'aice.aiproxy.observability.scope_type.provider',
      'aice.aiproxy.observability.scope_type.model',
      'aice.aiproxy.observability.scope_type.route',
      'aice.aiproxy.observability.scope_type.route_target',
      'aice.aiproxy.observability.event_type.recovered',
      'aice.aiproxy.observability.error_class.rate_limit',
      'aice.aiproxy.observability.forward_mode.direct',
      'aice.aiproxy.observability.forward_mode.translated',
      'aice.aiproxy.observability.reason_class.model_disabled',
      'aice.aiproxy.observability.reason_class.model_enabled',
      'aice.aiproxy.observability.reason_class.provider_disabled',
      'aice.aiproxy.observability.reason_class.provider_enabled',
      'aice.aiproxy.observability.reason_class.route_disabled',
      'aice.aiproxy.observability.reason_class.route_enabled',
      'aice.aiproxy.observability.reason_class.routing_target_disabled',
      'aice.aiproxy.observability.reason_class.routing_target_enabled',
      'aice.aiproxy.observability.reason_class.key_disabled',
      'aice.aiproxy.observability.reason_class.key_enabled',
    ].includes(key),
    $t: key => `label:${key}`,
  }

  it('localizes known enum values and falls back to raw values', () => {
    expect(requestStatusLabel('success', vm)).toBe('label:aice.aiproxy.observability.status_success')
    expect(requestStatusLabel('degraded', vm)).toBe('label:aice.aiproxy.observability.status_degraded')
    expect(requestStatusLabel('failure', vm)).toBe('failure')
    expect(scopeTypeLabel('route_strategy', vm)).toBe('label:aice.aiproxy.observability.scope_type.route_strategy')
    expect(scopeTypeLabel('provider', vm)).toBe('label:aice.aiproxy.observability.scope_type.provider')
    expect(scopeTypeLabel('model', vm)).toBe('label:aice.aiproxy.observability.scope_type.model')
    expect(scopeTypeLabel('route', vm)).toBe('label:aice.aiproxy.observability.scope_type.route')
    expect(scopeTypeLabel('route_target', vm)).toBe('label:aice.aiproxy.observability.scope_type.route_target')
    expect(healthEventTypeLabel('recovered', vm)).toBe('label:aice.aiproxy.observability.event_type.recovered')
    expect(healthEventTypeLabel('custom_event', vm)).toBe('custom_event')
    expect(errorClassLabel('rate_limit', vm)).toBe('label:aice.aiproxy.observability.error_class.rate_limit')
    expect(errorClassLabel('custom_class', vm)).toBe('custom_class')
    expect(fallbackReasonLabel('stream_started_no_fallback', vm)).toBe('label:aice.aiproxy.observability.fallback_reason.stream_started_no_fallback')
    expect(fallbackReasonLabel('target_failover', vm)).toBe('target_failover')
    expect(forwardModeLabel('direct', vm)).toBe('label:aice.aiproxy.observability.forward_mode.direct')
    expect(forwardModeLabel('translated', vm)).toBe('label:aice.aiproxy.observability.forward_mode.translated')
    expect(reasonClassLabel('model_disabled', vm)).toBe('label:aice.aiproxy.observability.reason_class.model_disabled')
    expect(reasonClassLabel('model_enabled', vm)).toBe('label:aice.aiproxy.observability.reason_class.model_enabled')
    expect(reasonClassLabel('provider_disabled', vm)).toBe('label:aice.aiproxy.observability.reason_class.provider_disabled')
    expect(reasonClassLabel('provider_enabled', vm)).toBe('label:aice.aiproxy.observability.reason_class.provider_enabled')
    expect(reasonClassLabel('route_disabled', vm)).toBe('label:aice.aiproxy.observability.reason_class.route_disabled')
    expect(reasonClassLabel('route_enabled', vm)).toBe('label:aice.aiproxy.observability.reason_class.route_enabled')
    expect(reasonClassLabel('routing_target_disabled', vm)).toBe('label:aice.aiproxy.observability.reason_class.routing_target_disabled')
    expect(reasonClassLabel('routing_target_enabled', vm)).toBe('label:aice.aiproxy.observability.reason_class.routing_target_enabled')
    expect(reasonClassLabel('key_disabled', vm)).toBe('label:aice.aiproxy.observability.reason_class.key_disabled')
    expect(reasonClassLabel('key_enabled', vm)).toBe('label:aice.aiproxy.observability.reason_class.key_enabled')
    expect(forwardModeLabel('', vm)).toBe('-')
    expect(forwardAdapterLabel('openai_to_anthropic')).toBe('OpenAI Chat → Anthropic Messages')
    expect(forwardAdapterLabel('custom_adapter')).toBe('custom_adapter')
    expect(forwardAdapterLabel('')).toBe('-')
    expect(requestStatusLabel('', vm)).toBe('-')
  })
})
