import { shallowMount } from '@vue/test-utils'
import RoutingTrafficPanel from '../RoutingTrafficPanel.vue'

const mockPerformAction = jest.fn()

jest.mock('@/utils/manager', () => ({
  Manager: jest.fn().mockImplementation(() => ({
    performAction: mockPerformAction,
  })),
}), { virtual: true })

jest.mock('@Ai/utils/aiproxyRouteStats', () => ({
  buildRouteStatsWindow: () => ({ since_hour: '2026-12-21T13:00:00Z', until_hour: '2026-12-22T13:00:00Z' }),
  formatTrafficCount: value => String(value || 0),
  formatTrafficHour: value => String(value || '-'),
  formatTrafficPercent: value => `${value || 0}%`,
  normalizeRouteStats: payload => ({
    ...(payload || {}),
    total_requests: payload?.total_requests || 0,
    total_successes: payload?.total_successes || 0,
    total_failures: payload?.total_failures || 0,
    total_attempts: payload?.total_attempts || 0,
    total_attempt_successes: payload?.total_attempt_successes || 0,
    total_attempt_failures: payload?.total_attempt_failures || 0,
    total_skipped_count: payload?.total_skipped_count || 0,
    total_fallback_count: payload?.total_fallback_count || 0,
    total_tokens: payload?.total_tokens || 0,
    total_cost_micro: payload?.total_cost_micro || 0,
    targets: Array.isArray(payload?.targets) ? payload.targets : [],
  }),
  routeTargetTotalTokens: target => (target?.uncached_input_tokens || 0) + (target?.output_tokens || 0),
  routeTrafficColor: () => '#5B8FF9',
}), { virtual: true })

jest.mock('@Ai/utils/aiproxyFormat', () => ({
  errorClassLabel: value => value || '',
  extractAiproxyError: error => (error && error.message) || '',
  formatMicros: value => String(value || 0),
  unwrapAiproxyActionData: (res, key) => {
    const body = (res && res.data) || res || {}
    return key && body[key] ? body[key] : body
  },
}), { virtual: true })

const STUBS = {
  'a-alert': true,
  'a-radio-group': { template: '<div><slot /></div>' },
  'a-radio-button': { template: '<button><slot /></button>' },
  'a-button': { template: '<button><slot /></button>' },
  'a-spin': { template: '<div><slot /></div>' },
  'a-empty': true,
  'a-tag': { template: '<span><slot /></span>' },
  'a-table': {
    props: ['dataSource'],
    render (h) {
      return h('div', { class: 'table-stub' }, (this.dataSource || []).map(row => row.target_id).join(','))
    },
  },
}

function mountPanel () {
  return shallowMount(RoutingTrafficPanel, {
    propsData: {
      resId: 'route-1',
      data: { id: 'route-1', model_key: 'refact' },
    },
    mocks: {
      $t: key => key,
    },
    stubs: STUBS,
  })
}

describe('RoutingTrafficPanel', () => {
  beforeEach(() => {
    mockPerformAction.mockReset()
    mockPerformAction.mockResolvedValue({
      data: {
        ai_routing: {
          route_id: 'route-1',
          since_hour: '2026-12-21T13:00:00Z',
          until_hour: '2026-12-22T13:00:00Z',
          total_requests: 4,
          total_successes: 4,
          targets: [
            { target_id: 'target-qwen', model_key: 'Qwen3-0.6B', provider_name: 'vllm', provider_key: 'vllm', enabled: true, requests: 3, successes: 3, share: 75, configured_share: 50 },
            { target_id: 'target-moon', model_key: 'moonshot-v1-128k', provider_name: 'moonshot', provider_key: 'moonshot', enabled: true, requests: 1, successes: 1, share: 25, configured_share: 50 },
          ],
        },
      },
    })
  })

  it('fetches target stats for the route and emits view-requests for a target', async () => {
    const wrapper = mountPanel()
    await wrapper.vm.fetchStats()
    await wrapper.vm.$nextTick()
    expect(mockPerformAction).toHaveBeenCalledWith(expect.objectContaining({
      id: 'route-1',
      action: 'target-stats',
    }))
    expect(wrapper.vm.displayTargets).toHaveLength(2)
    expect(wrapper.text()).toContain('Qwen3-0.6B')
    expect(wrapper.text()).toContain('moonshot-v1-128k')
    wrapper.vm.viewRequests({ target_id: 'target-qwen', requests: 3 })
    expect(wrapper.emitted()['view-requests'][0]).toEqual([{ targetId: 'target-qwen', mode: 'final' }])
    wrapper.vm.viewRequests({ target_id: 'target-moon', requests: 0, attempts: 1 })
    expect(wrapper.emitted()['view-requests'][1]).toEqual([{ targetId: 'target-moon', mode: 'attempt' }])
    wrapper.destroy()
  })
})
