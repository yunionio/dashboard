import {
  buildConfiguredTargetRows,
  buildRouteStatsWindow,
  formatTrafficCount,
  formatTrafficHour,
  formatTrafficPercent,
  mergeRouteTrafficRows,
  normalizeRouteStats,
  routeTargetTotalTokens,
  routeTokenBreakdown,
} from '../aiproxyRouteStats'

describe('aiproxyRouteStats', () => {
  it('builds UTC hour-aligned windows including the current hour', () => {
    const now = new Date('2026-12-22T12:34:56Z')
    expect(buildRouteStatsWindow(24, now)).toEqual({
      since_hour: '2026-12-21T13:00:00Z',
      until_hour: '2026-12-22T13:00:00Z',
    })
    expect(buildRouteStatsWindow(1, now)).toEqual({
      since_hour: '2026-12-22T12:00:00Z',
      until_hour: '2026-12-22T13:00:00Z',
    })
  })

  it('normalizes stats and recomputes missing share from request counts', () => {
    const stats = normalizeRouteStats({
      route_id: 'r1',
      targets: [
        {
          target_id: 't1',
          model_key: 'Qwen3-0.6B',
          requests: 3,
          successes: 3,
          uncached_input_tokens: 10,
          cached_read_tokens: 2,
          cache_write_tokens: 1,
          output_tokens: 4,
          cost_micro: 100,
          enabled: true,
          health_status: 'available',
          health_reason: '',
          attempts: 2,
          attempt_successes: 2,
          attempt_failures: 0,
          skipped_count: 1,
          fallback_count: 1,
          last_error_class: 'rate_limit',
          last_error_message: 'rate limit exceeded',
        },
        {
          target_id: 't2',
          model_key: 'moonshot-v1-128k',
          requests: 1,
          successes: 1,
          provider_name: 'moonshot',
          provider_key: 'moonshot',
          enabled: false,
          health_status: 'unavailable',
          health_reason: 'target_model_disabled',
          is_history_only: true,
        },
      ],
    })
    expect(stats.total_requests).toBe(4)
    expect(stats.targets[0].share).toBe(75)
    expect(stats.targets[1].share).toBe(25)
    expect(stats.targets[1].enabled).toBe(false)
    expect(stats.targets[1].health_status).toBe('unavailable')
    expect(stats.targets[1].health_reason).toBe('target_model_disabled')
    expect(stats.targets[1].is_history_only).toBe(true)
    expect(stats.targets[0].attempts).toBe(2)
    expect(stats.targets[0].attempt_successes).toBe(2)
    expect(stats.targets[0].skipped_count).toBe(1)
    expect(stats.targets[0].last_error_class).toBe('rate_limit')
    expect(stats.total_attempts).toBe(2)
    expect(stats.total_attempt_successes).toBe(2)
    expect(stats.total_skipped_count).toBe(1)
    expect(routeTargetTotalTokens(stats.targets[0])).toBe(17)
    expect(stats.total_tokens).toBe(17)
    expect(stats.total_uncached_input_tokens).toBe(10)
    expect(stats.total_cached_read_tokens).toBe(2)
    expect(stats.total_cache_write_tokens).toBe(1)
    expect(stats.total_output_tokens).toBe(4)
    const breakdown = routeTokenBreakdown(stats)
    expect(breakdown).toEqual({
      uncachedInput: 10,
      cachedRead: 2,
      cacheWrite: 1,
      output: 4,
      reasoning: 0,
      total: 17,
    })
  })

  it('breaks down total tokens and keeps reasoning as an output detail', () => {
    const breakdown = routeTokenBreakdown({
      targets: [{
        uncached_input_tokens: 100,
        cached_read_tokens: 50,
        cache_write_tokens: 25,
        output_tokens: 20,
        reasoning_tokens: 8,
      }],
    })
    expect(breakdown).toEqual({
      uncachedInput: 100,
      cachedRead: 50,
      cacheWrite: 25,
      output: 20,
      reasoning: 8,
      total: 195,
    })
    expect(breakdown.total).toBe(195)
  })

  it('formats percentages, counts and UTC hour labels', () => {
    expect(formatTrafficPercent(0)).toBe('0%')
    expect(formatTrafficPercent(0.02)).toBe('<0.1%')
    expect(formatTrafficPercent(33.333)).toBe('33.3%')
    expect(formatTrafficCount(999)).toBe('999')
    expect(formatTrafficCount(12345)).toBe('12.3k')
    expect(formatTrafficCount(1200000)).toBe('1.2M')
    expect(formatTrafficHour('2026-12-22T13:00:00Z')).toBe('2026-12-22 13:00 UTC')
    expect(formatTrafficHour('')).toBe('-')
  })
})

describe('buildConfiguredTargetRows', () => {
  it('sorts targets and calculates enabled target shares within each priority tier', () => {
    const rows = buildConfiguredTargetRows([
      { id: 't3', ai_model_id: 'm3', priority: 200, weight: 5, enabled: false },
      { id: 't2', ai_model_id: 'm2', priority: 100, weight: 3, enabled: true },
      { id: 't1', ai_model_id: 'm1', priority: 100, weight: 1, enabled: true },
    ], {
      m1: { model_key: 'model-a', name: 'Model A', providerName: 'vllm', providerKey: 'vllm' },
      m2: { model_key: 'model-b', name: 'Model B', providerName: 'moonshot', providerKey: 'moonshot' },
      m3: { model_key: 'model-c', name: 'Model C', providerName: 'vllm', providerKey: 'vllm' },
    })
    expect(rows.map(row => row.id)).toEqual(['t2', 't1', 't3'])
    expect(rows[0].configured_share).toBe(75)
    expect(rows[1].configured_share).toBe(25)
    expect(rows[2].configured_share).toBe(0)
    expect(rows[0].model_key).toBe('model-b')
    expect(rows[0].provider_key).toBe('moonshot')
  })
})

describe('mergeRouteTrafficRows', () => {
  it('merges configured targets with stats by target id and keeps zero-traffic targets', () => {
    const configured = buildConfiguredTargetRows([
      { id: 't1', ai_model_id: 'm1', priority: 100, weight: 1, enabled: true },
      { id: 't2', ai_model_id: 'm2', priority: 100, weight: 1, enabled: true },
    ], {
      m1: { model_key: 'model-a', providerName: 'vllm', providerKey: 'vllm' },
      m2: { model_key: 'model-b', providerName: 'moonshot', providerKey: 'moonshot' },
    })
    const stats = normalizeRouteStats({
      targets: [
        { target_id: 't1', requests: 4, successes: 3, failures: 1, share: 100, attempts: 5, skipped_count: 2, fallback_count: 1, cost_micro: 100, last_error_class: 'rate_limit', health_status: 'unavailable', health_reason: 'credential_invalid: HTTP 401' },
      ],
    })
    const rows = mergeRouteTrafficRows(configured, stats)
    expect(rows).toHaveLength(2)
    expect(rows[0].target_id).toBe('t1')
    expect(rows[0].requests).toBe(4)
    expect(rows[0].share).toBe(100)
    expect(rows[0].configured_share).toBe(50)
    expect(rows[0].attempts).toBe(5)
    expect(rows[0].skipped_count).toBe(2)
    expect(rows[0].health_status).toBe('unavailable')
    expect(rows[0].health_reason).toBe('credential_invalid: HTTP 401')
    expect(rows[0].is_history_only).toBe(false)
    expect(rows[1].target_id).toBe('t2')
    expect(rows[1].requests).toBe(0)
    expect(rows[1].share).toBe(0)
    expect(rows[1].is_history_only).toBe(false)
  })

  it('appends history-only stats rows after configured rows sorted by requests', () => {
    const configured = buildConfiguredTargetRows([
      { id: 't1', ai_model_id: 'm1', priority: 100, weight: 1, enabled: true },
    ], { m1: { model_key: 'model-a', providerName: 'vllm' } })
    const stats = normalizeRouteStats({
      targets: [
        { target_id: 't1', requests: 5, successes: 5, share: 50 },
        { target_id: 'old-small', model_key: 'old-small', provider_name: 'old', requests: 1, share: 10, is_history_only: true },
        { target_id: 'old-large', model_key: 'old-large', provider_name: 'old', requests: 4, share: 40, is_history_only: true },
      ],
    })
    const rows = mergeRouteTrafficRows(configured, stats)
    expect(rows.map(row => row.target_id)).toEqual(['t1', 'old-large', 'old-small'])
    expect(rows[1].is_history_only).toBe(true)
    expect(rows[1].model_key).toBe('old-large')
    expect(rows[1].provider_name).toBe('old')
    expect(rows[2].requests).toBe(1)
  })
})
