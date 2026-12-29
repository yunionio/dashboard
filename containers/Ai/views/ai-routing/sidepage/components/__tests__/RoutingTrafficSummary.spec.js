import { shallowMount } from '@vue/test-utils'
import { normalizeRouteStats } from '@Ai/utils/aiproxyRouteStats'
import RoutingTrafficSummary from '../RoutingTrafficSummary.vue'

jest.mock('@Ai/utils/aiproxyRouteStats', () => jest.requireActual('../../../../../utils/aiproxyRouteStats'), { virtual: true })

function mountSummary (stats) {
  return shallowMount(RoutingTrafficSummary, {
    propsData: { stats },
    mocks: {
      $t: key => key,
      $te: () => true,
    },
  })
}

function testStats () {
  return normalizeRouteStats({
    total_requests: 2,
    total_successes: 1,
    total_failures: 1,
    total_attempts: 3,
    total_attempt_successes: 2,
    total_attempt_failures: 1,
    total_fallback_count: 1,
    total_skipped_count: 2,
    total_uncached_input_tokens: 100,
    total_cached_read_tokens: 50,
    total_cache_write_tokens: 25,
    total_output_tokens: 20,
    total_reasoning_tokens: 8,
    targets: [
      {
        target_id: 't1',
        requests: 1,
        successes: 1,
        attempts: 2,
        attempt_successes: 2,
        attempt_failures: 0,
        latency_avg_ms: 100,
        latency_max_ms: 300,
        attempt_latency_avg_ms: 80,
        uncached_input_tokens: 60,
        cached_read_tokens: 20,
        cache_write_tokens: 10,
        output_tokens: 10,
        reasoning_tokens: 4,
        enabled: true,
      },
      {
        target_id: 't2',
        requests: 1,
        successes: 0,
        attempts: 1,
        attempt_successes: 0,
        attempt_failures: 1,
        latency_avg_ms: 300,
        latency_max_ms: 500,
        attempt_latency_avg_ms: 260,
        uncached_input_tokens: 40,
        cached_read_tokens: 30,
        cache_write_tokens: 15,
        output_tokens: 10,
        reasoning_tokens: 4,
        enabled: true,
      },
      {
        target_id: 'history',
        requests: 0,
        is_history_only: true,
      },
    ],
  })
}

describe('RoutingTrafficSummary', () => {
  it('renders lightweight request, attempt, latency and token composition metrics', () => {
    const wrapper = mountSummary(testStats())
    expect(wrapper.findAll('.traffic-kpi-card')).toHaveLength(4)
    expect(wrapper.find('e-chart').exists()).toBe(false)
    expect(wrapper.findAll('.kpi-bar')).toHaveLength(3)
    expect(wrapper.text()).toContain('aice.aiproxy.routing_traffic.total_requests')
    expect(wrapper.text()).toContain('50%')
    expect(wrapper.vm.activeTargetsText).toContain('2/2')
    expect(wrapper.vm.attemptSuccessRateText).toBe('66.7%')
    expect(wrapper.text()).toContain('aice.aiproxy.routing_traffic.attempt_success_rate')
    expect(wrapper.text()).not.toContain('aice.aiproxy.routing_traffic.avg_attempts_per_request')
    expect(wrapper.vm.requestSuccessPercent).toBe(50)
    expect(wrapper.vm.requestFailurePercent).toBe(50)
    expect(wrapper.vm.attemptSuccessPercent).toBeCloseTo(66.666, 2)
    expect(wrapper.vm.attemptFailurePercent).toBeCloseTo(33.333, 2)
    expect(wrapper.vm.requestColors).toEqual({ success: '#52C41A', failure: '#FF4D4F' })
    expect(wrapper.vm.attemptColors).toEqual({ success: '#1890FF', failure: '#FA8C16' })
    expect(wrapper.vm.avgLatencyText).toBe('200ms')
    expect(wrapper.vm.maxLatencyText).toBe('500ms')
    expect(wrapper.text()).toContain('aice.aiproxy.routing_traffic.avg_latency')
    expect(wrapper.text()).toContain('aice.aiproxy.routing_traffic.max_latency')
    expect(wrapper.vm.tokenBreakdown.total).toBe(195)
    expect(wrapper.vm.tokenBreakdown.reasoning).toBe(8)
    const segments = wrapper.vm.tokenSegments
    expect(segments.map(item => item.value)).toEqual([100, 50, 25, 20])
    expect(segments.map(item => item.percentText)).toEqual(['51.3%', '25.6%', '12.8%', '10.3%'])
    expect(wrapper.vm.visibleTokenSegments).toHaveLength(4)
    expect(wrapper.findAll('.kpi-bar-segment')).toHaveLength(8)
    expect(wrapper.text()).toContain('aice.aiproxy.routing_traffic.token_reasoning')
    wrapper.destroy()
  })

  it('keeps all token segments in the legend and omits zero values only from the stacked bar', () => {
    const wrapper = mountSummary(normalizeRouteStats({
      targets: [{
        requests: 1,
        uncached_input_tokens: 60,
        cached_read_tokens: 0,
        cache_write_tokens: 0,
        output_tokens: 40,
      }],
    }))
    expect(wrapper.vm.tokenSegments.map(item => item.key)).toEqual(['uncachedInput', 'cachedRead', 'cacheWrite', 'output'])
    expect(wrapper.text()).toContain('aice.aiproxy.routing_traffic.token_cached_read')
    expect(wrapper.text()).toContain('aice.aiproxy.routing_traffic.token_cache_write')
    expect(wrapper.findAll('.token-legend-item.is-zero')).toHaveLength(2)
    expect(wrapper.vm.visibleTokenSegments.map(item => item.key)).toEqual(['uncachedInput', 'output'])
    expect(wrapper.findAll('.kpi-bar-segment')).toHaveLength(2)
    wrapper.destroy()
  })

  it('shows placeholders when there is no traffic', () => {
    const wrapper = mountSummary(normalizeRouteStats({}))
    expect(wrapper.vm.successRateText).toBe('-')
    expect(wrapper.vm.attemptSuccessRateText).toBe('-')
    expect(wrapper.vm.avgLatencyText).toBe('-')
    expect(wrapper.vm.maxLatencyText).toBe('-')
    expect(wrapper.vm.tokenBreakdown.total).toBe(0)
    expect(wrapper.findAll('.kpi-bar-segment')).toHaveLength(0)
    wrapper.destroy()
  })
})
