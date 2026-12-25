import { shallowMount } from '@vue/test-utils'
import AiProxyUsage from '../index.vue'
jest.mock('@/components/DateTime', () => ({ name: 'DateTime', render (h) { return h('div') } }))
jest.mock('../components/AiproxyObservabilityPanel.vue', () => ({ name: 'AiproxyObservabilityPanel', render (h) { return h('div') } }))
jest.mock('@/components/Uchart', () => ({ name: 'Uchart', render (h) { return h('div') } }))

const LABELS = {
  'aice.aiproxy.usage.title': '用量分析',
  'aice.aiproxy.usage.overview_tab': '用量总览',
  'aice.aiproxy.request_records': '请求记录',
  'aice.aiproxy.health_events': '健康事件',
}

function flushPromises () {
  return new Promise(resolve => setTimeout(resolve, 0))
}

describe('AiProxyUsage page', () => {
  it('loads overview and analysis together and keeps a single overview tab', async () => {
    const manager = {
      get: jest.fn(({ id }) => Promise.resolve({
        data: id === 'overview'
          ? { summary: { request_count: 2 }, series: [], truncated: false }
          : { summary: { request_count: 2 }, model_composition: [], truncated: true },
      })),
      getSpecific: jest.fn(() => Promise.resolve({ data: { model: [], provider: [], source: [] } })),
    }
    function MockManager () { return manager }
    const wrapper = shallowMount(AiProxyUsage, {
      mocks: {
        $t: key => LABELS[key] || key,
        $route: { path: '/ai-proxy-usage', query: {} },
        $router: { replace: jest.fn(() => Promise.resolve()) },
        $Manager: MockManager,
        $store: { getters: { scope: 'system' } },
      },
      stubs: {
        'page-header': true,
        'page-body': true,
        'usage-toolbar': true,
        'truncated-alert': true,
        'usage-hero': true,
        'usage-trend-chart': true,
        'usage-breakdown-card': true,
        'usage-calendar-heatmap': true,
        'aiproxy-observability-panel': true,
        'a-alert': true,
        'a-button': true,
        'a-row': true,
        'a-col': true,
      },
    })
    await flushPromises()
    expect(wrapper.vm.filters.range).toBe('1d')
    expect(wrapper.vm.tabs.map(tab => tab.key)).toEqual(['overview', 'requests', 'events'])
    expect(wrapper.vm.tabs.map(tab => tab.label)).toEqual(['用量总览', '请求记录', '健康事件'])
    expect(wrapper.vm.chartMetric).toBe('tokens')
    const ids = manager.get.mock.calls.map(call => call[0].id).sort()
    expect(ids).toEqual(['analysis', 'heatmap', 'overview', 'token-breakdown'])
    expect(wrapper.vm.overviewData.summary.request_count).toBe(2)
    expect(wrapper.vm.analysisData.summary.request_count).toBe(2)
    expect(wrapper.vm.truncated).toBe(true)
    wrapper.destroy()
  })

  it('shows full-range composition by default and fetches clicked bucket composition', async () => {
    const calls = []
    const manager = {
      get: jest.fn((req) => {
        calls.push(req)
        if (req.id === 'overview') {
          return Promise.resolve({
            data: {
              summary: { request_count: 2, token_count: 30 },
              series: [
                { timestamp: '2026-12-23T10:00:00Z', token_count: 10, input_tokens: 6, output_tokens: 4, request_count: 1 },
                { timestamp: '2026-12-23T11:00:00Z', token_count: 20, input_tokens: 12, output_tokens: 8, request_count: 1 },
              ],
            },
          })
        }
        return Promise.resolve({
          data: {
            summary: { request_count: 1, token_count: 20 },
            ai_provider_composition: [{ id: 'p1', name: 'DeepSeek', token_count: 20 }],
            model_composition: [{ id: 'deepseek-v4', name: 'deepseek-v4', token_count: 20 }],
            api_key_composition: [{ id: 'vk1', name: 'main', token_count: 20 }],
          },
        })
      }),
      getSpecific: jest.fn(() => Promise.resolve({ data: {} })),
    }
    function MockManager () { return manager }
    const wrapper = shallowMount(AiProxyUsage, {
      mocks: {
        $t: key => LABELS[key] || key,
        $route: { path: '/ai-proxy-usage', query: { metric: 'tokens', range: 'custom', start: '2026-12-23T10:00:00Z', end: '2026-12-23T12:00:00Z' } },
        $router: { replace: jest.fn(() => Promise.resolve()) },
        $Manager: MockManager,
        $store: { getters: { scope: 'system' } },
      },
      stubs: {
        'page-header': true,
        'page-body': true,
        'usage-toolbar': true,
        'truncated-alert': true,
        'usage-hero': true,
        'usage-trend-chart': true,
        'usage-breakdown-card': true,
        'usage-calendar-heatmap': true,
        'aiproxy-observability-panel': true,
        'a-alert': true,
        'a-button': true,
        'a-row': true,
        'a-col': true,
      },
    })
    await flushPromises()
    await flushPromises()
    expect(wrapper.vm.tokenBuckets.length).toBeGreaterThan(0)
    expect(wrapper.vm.selectedBucket).toBeNull()
    expect(wrapper.vm.compositionBucket.isFullRange).toBe(true)
    expect(wrapper.vm.compositionData.summary.request_count).toBe(1)
    expect(calls.find(call => call.id === 'analysis' && call.params && call.params.start === '2026-12-23T11:00:00Z')).toBeFalsy()
    const targetBucket = wrapper.vm.tokenBuckets.find(bucket => bucket.token_count === 20)
    wrapper.vm.onSelectBucket(targetBucket)
    await flushPromises()
    expect(wrapper.vm.selectedBucket).toBeTruthy()
    expect(wrapper.vm.selectedBucket.token_count).toBe(20)
    const bucketCall = calls.find(call => call.id === 'analysis' && call.params && call.params.start === '2026-12-23T11:00:00Z')
    expect(bucketCall).toBeTruthy()
    expect(bucketCall.params.end).toBe('2026-12-23T12:00:00Z')
    expect(wrapper.vm.bucketComposition.model_composition[0].name).toBe('deepseek-v4')
    wrapper.destroy()
  })

  it('uses distinct request keys for main analysis and bucket composition', async () => {
    const calls = []
    const manager = {
      get: jest.fn((req) => {
        calls.push(req)
        if (req.id === 'overview') {
          return Promise.resolve({
            data: {
              summary: { request_count: 1, token_count: 10 },
              series: [{ timestamp: '2026-12-23T10:00:00Z', token_count: 10, request_count: 1 }],
            },
          })
        }
        if (req.id === 'token-breakdown') {
          return Promise.resolve({ data: { dimension: 'provider', buckets: [] } })
        }
        return Promise.resolve({ data: { summary: { request_count: 1, token_count: 10 }, ai_provider_composition: [] } })
      }),
      getSpecific: jest.fn(() => Promise.resolve({ data: {} })),
    }
    function MockManager () { return manager }
    const wrapper = shallowMount(AiProxyUsage, {
      mocks: {
        $t: key => LABELS[key] || key,
        $route: { path: '/ai-proxy-usage', query: { range: 'custom', start: '2026-12-23T10:00:00Z', end: '2026-12-23T11:00:00Z' } },
        $router: { replace: jest.fn(() => Promise.resolve()) },
        $Manager: MockManager,
        $store: { getters: { scope: 'system' } },
      },
      stubs: {
        'page-header': true,
        'page-body': true,
        'usage-toolbar': true,
        'truncated-alert': true,
        'usage-hero': true,
        'usage-trend-chart': true,
        'usage-breakdown-card': true,
        'usage-calendar-heatmap': true,
        'aiproxy-observability-panel': true,
        'a-alert': true,
        'a-button': true,
        'a-row': true,
        'a-col': true,
      },
    })
    await flushPromises()
    await flushPromises()
    const targetBucket = wrapper.vm.tokenBuckets.find(bucket => bucket.token_count > 0) || wrapper.vm.tokenBuckets[0]
    wrapper.vm.onSelectBucket(targetBucket)
    await flushPromises()
    const analysisCalls = calls.filter(call => call.id === 'analysis')
    const keys = analysisCalls.map(call => call.params.$t)
    expect(keys).toContain('usage-analysis-main')
    expect(keys).toContain('usage-analysis-bucket')
    expect(new Set(keys).size).toBe(keys.length)
    wrapper.destroy()
  })

  it('keeps overview data when analysis is cancelled and does not show an error', async () => {
    const manager = {
      get: jest.fn(({ id }) => {
        if (id === 'overview') {
          return Promise.resolve({ data: { summary: { request_count: 3, token_count: 30 }, series: [] } })
        }
        if (id === 'token-breakdown') {
          return Promise.resolve({ data: { buckets: [] } })
        }
        const err = { __CANCEL__: true, message: 'canceled' }
        return Promise.reject(err)
      }),
      getSpecific: jest.fn(() => Promise.resolve({ data: {} })),
    }
    function MockManager () { return manager }
    const wrapper = shallowMount(AiProxyUsage, {
      mocks: {
        $t: key => LABELS[key] || key,
        $route: { path: '/ai-proxy-usage', query: { range: '12h' } },
        $router: { replace: jest.fn(() => Promise.resolve()) },
        $Manager: MockManager,
        $store: { getters: { scope: 'system' } },
      },
      stubs: {
        'page-header': true,
        'page-body': true,
        'usage-toolbar': true,
        'truncated-alert': true,
        'usage-hero': true,
        'usage-trend-chart': true,
        'usage-breakdown-card': true,
        'usage-calendar-heatmap': true,
        'aiproxy-observability-panel': true,
        'a-alert': true,
        'a-button': true,
        'a-row': true,
        'a-col': true,
      },
    })
    await flushPromises()
    expect(wrapper.vm.overviewData.summary.request_count).toBe(3)
    expect(wrapper.vm.analysisData).toBe(null)
    expect(wrapper.vm.loadError).toBe('')
    wrapper.destroy()
  })

  it('clears a selected bucket and returns to full-range composition after time range changes', async () => {
    let overviewCalls = 0
    const calls = []
    const manager = {
      get: jest.fn((req) => {
        calls.push(req)
        if (req.id === 'overview') {
          overviewCalls++
          const series = overviewCalls === 1
            ? [
              { timestamp: '2026-12-23T10:00:00Z', token_count: 10, input_tokens: 6, output_tokens: 4, request_count: 1 },
              { timestamp: '2026-12-23T11:00:00Z', token_count: 20, input_tokens: 12, output_tokens: 8, request_count: 1 },
            ]
            : [
              { timestamp: '2026-12-23T10:00:00Z', token_count: 10, input_tokens: 6, output_tokens: 4, request_count: 1 },
              { timestamp: '2026-12-23T11:00:00Z', token_count: 20, input_tokens: 12, output_tokens: 8, request_count: 1 },
              { timestamp: '2026-12-23T12:00:00Z', token_count: 30, input_tokens: 18, output_tokens: 12, request_count: 1 },
            ]
          return Promise.resolve({ data: { summary: { request_count: overviewCalls, token_count: 60 }, series } })
        }
        if (req.id === 'token-breakdown') {
          return Promise.resolve({ data: { dimension: 'provider', buckets: [] } })
        }
        return Promise.resolve({
          data: {
            summary: { request_count: overviewCalls, token_count: 60 },
            ai_provider_composition: [{ id: 'p1', name: 'DeepSeek', token_count: 60 }],
            model_composition: [{ id: 'deepseek-v4', name: 'deepseek-v4', token_count: 60 }],
            api_key_composition: [{ id: 'vk1', name: 'main', token_count: 60 }],
          },
        })
      }),
      getSpecific: jest.fn(() => Promise.resolve({ data: {} })),
    }
    function MockManager () { return manager }
    const wrapper = shallowMount(AiProxyUsage, {
      mocks: {
        $t: key => LABELS[key] || key,
        $route: { path: '/ai-proxy-usage', query: { metric: 'tokens', range: 'custom', start: '2026-12-23T10:00:00Z', end: '2026-12-23T12:00:00Z' } },
        $router: { replace: jest.fn(() => Promise.resolve()) },
        $Manager: MockManager,
        $store: { getters: { scope: 'system' } },
      },
      stubs: {
        'page-header': true,
        'page-body': true,
        'usage-toolbar': true,
        'truncated-alert': true,
        'usage-hero': true,
        'usage-trend-chart': true,
        'usage-breakdown-card': true,
        'usage-calendar-heatmap': true,
        'aiproxy-observability-panel': true,
        'a-alert': true,
        'a-button': true,
        'a-row': true,
        'a-col': true,
      },
    })
    await flushPromises()
    await flushPromises()
    const selected = wrapper.vm.tokenBuckets.find(bucket => bucket.start === '2026-12-23T11:00:00Z')
    wrapper.vm.onSelectBucket(selected)
    await flushPromises()
    expect(wrapper.vm.selectedBucket.start).toBe('2026-12-23T11:00:00Z')

    wrapper.vm.onFiltersUpdate({ range: 'custom', start: '2026-12-23T10:00:00Z', end: '2026-12-23T13:00:00Z' })
    expect(wrapper.vm.selectedBucketKey).toBe('')
    expect(wrapper.vm.bucketComposition).toBe(null)
    expect(wrapper.vm.compositionData).toBe(null)
    await flushPromises()
    await flushPromises()
    expect(wrapper.vm.selectedBucketKey).toBe('')
    expect(wrapper.vm.selectedBucket).toBe(null)
    expect(wrapper.vm.compositionBucket.isFullRange).toBe(true)
    expect(wrapper.vm.compositionBucket.start).toBe('2026-12-23T10:00:00Z')
    expect(wrapper.vm.compositionBucket.end).toBe('2026-12-23T13:00:00Z')
    expect(wrapper.vm.compositionBucket.rangeLabel).toContain('2026-12-23')
    expect(wrapper.vm.compositionData).toBe(wrapper.vm.analysisData)
    expect(wrapper.vm.compositionData.summary.token_count).toBe(60)
    const latestBucketCall = calls.filter(call => call.id === 'analysis').find(call => call.params && call.params.start === '2026-12-23T12:00:00Z')
    expect(latestBucketCall).toBeFalsy()
    wrapper.destroy()
  })

  it('applies provider and model filters together from breakdown rows', async () => {
    const manager = {
      get: jest.fn(({ id }) => Promise.resolve({
        data: id === 'overview'
          ? { summary: { request_count: 1 }, series: [] }
          : { summary: { request_count: 1 }, ai_provider_composition: [] },
      })),
      getSpecific: jest.fn(() => Promise.resolve({ data: {} })),
    }
    function MockManager () { return manager }
    const wrapper = shallowMount(AiProxyUsage, {
      mocks: {
        $t: key => LABELS[key] || key,
        $route: { path: '/ai-proxy-usage', query: { range: '12h' } },
        $router: { replace: jest.fn(() => Promise.resolve()) },
        $Manager: MockManager,
        $store: { getters: { scope: 'system' } },
      },
      stubs: {
        'page-header': true,
        'page-body': true,
        'usage-toolbar': true,
        'truncated-alert': true,
        'usage-hero': true,
        'usage-trend-chart': true,
        'usage-breakdown-card': true,
        'usage-calendar-heatmap': true,
        'aiproxy-observability-panel': true,
        'a-alert': true,
        'a-button': true,
        'a-row': true,
        'a-col': true,
      },
    })
    await flushPromises()
    wrapper.vm.onApplyFilter({ filters: { provider: 'provider-a', model: 'deepseek-v4' } })
    await flushPromises()
    expect(wrapper.vm.filters.provider).toBe('provider-a')
    expect(wrapper.vm.filters.model).toBe('deepseek-v4')
    wrapper.vm.onApplyFilter({ filters: { provider: 'provider-b' } })
    await flushPromises()
    expect(wrapper.vm.filters.provider).toBe('provider-b')
    expect(wrapper.vm.filters.model).toBe('')
    wrapper.destroy()
  })

  it('fetches heatmap independently from the selected time range', async () => {
    const calls = []
    const manager = {
      get: jest.fn((req) => {
        calls.push(req)
        if (req.id === 'heatmap') {
          return Promise.resolve({
            data: {
              days: [{ date: '2026-12-20', request_count: 2, token_count: 20 }],
              summary: {},
              range_start: '2025-12-21T00:00:00Z',
              range_end: '2026-12-20T23:59:59Z',
            },
          })
        }
        if (req.id === 'overview') {
          return Promise.resolve({ data: { summary: { request_count: 2 }, series: [] } })
        }
        return Promise.resolve({ data: { summary: { request_count: 2 } } })
      }),
      getSpecific: jest.fn(() => Promise.resolve({ data: {} })),
    }
    function MockManager () { return manager }
    const wrapper = shallowMount(AiProxyUsage, {
      mocks: {
        $t: key => LABELS[key] || key,
        $route: { path: '/ai-proxy-usage', query: { range: '12h' } },
        $router: { replace: jest.fn(() => Promise.resolve()) },
        $Manager: MockManager,
        $store: { getters: { scope: 'system' } },
      },
      stubs: {
        'page-header': true,
        'page-body': true,
        'usage-toolbar': true,
        'truncated-alert': true,
        'usage-hero': true,
        'usage-trend-chart': true,
        'usage-breakdown-card': true,
        'usage-calendar-heatmap': true,
        'aiproxy-observability-panel': true,
        'a-alert': true,
        'a-button': true,
        'a-row': true,
        'a-col': true,
      },
    })
    await flushPromises()
    const heatmapCalls = () => calls.filter(call => call.id === 'heatmap')
    expect(heatmapCalls().length).toBe(1)
    expect(heatmapCalls()[0].params.timezone).toBeTruthy()
    expect(wrapper.vm.heatmapData.days.length).toBe(1)
    wrapper.vm.onFiltersUpdate({ range: '1d' })
    await flushPromises()
    expect(heatmapCalls().length).toBe(1)
    wrapper.vm.onFiltersUpdate({ provider: 'provider-a' })
    await flushPromises()
    expect(heatmapCalls().length).toBe(2)
    expect(heatmapCalls()[1].params.provider).toBe('provider-a')
    wrapper.vm.onShiftHeatmapWindow(-1)
    await flushPromises()
    expect(heatmapCalls().length).toBe(3)
    wrapper.vm.onResetHeatmapWindow()
    await flushPromises()
    expect(heatmapCalls().length).toBe(4)
    expect(wrapper.vm.isLatestHeatmapWindow).toBe(true)
    wrapper.destroy()
  })

  it('keeps the unified time toolbar visible and sends filters to observability tabs', async () => {
    const manager = {
      get: jest.fn(({ id }) => Promise.resolve({
        data: id === 'overview'
          ? { summary: { request_count: 1 }, series: [] }
          : { summary: { request_count: 1 } },
      })),
      getSpecific: jest.fn(() => Promise.resolve({ data: {} })),
    }
    function MockManager () { return manager }
    const wrapper = shallowMount(AiProxyUsage, {
      mocks: {
        $t: key => LABELS[key] || key,
        $route: { path: '/ai-proxy-usage', query: { tab: 'requests', range: 'custom', start: '2026-12-20T00:00:00Z', end: '2026-12-21T00:00:00Z' } },
        $router: { replace: jest.fn(() => Promise.resolve()) },
        $Manager: MockManager,
        $store: { getters: { scope: 'system' } },
      },
      stubs: {
        'page-header': true,
        'page-body': true,
        'usage-toolbar': {
          name: 'UsageToolbar',
          props: ['filters', 'loading', 'timeOnly'],
          template: '<div class="usage-toolbar-stub" />',
        },
        'aiproxy-observability-panel': {
          name: 'AiproxyObservabilityPanel',
          props: ['tab', 'loading', 'filters', 'refreshKey'],
          template: '<div class="observability-panel-stub" />',
        },
        'a-alert': true,
        'a-button': true,
        'a-row': true,
        'a-col': true,
      },
    })
    await flushPromises()
    const toolbar = wrapper.findComponent({ name: 'UsageToolbar' })
    expect(toolbar.exists()).toBe(true)
    expect(toolbar.props('timeOnly')).toBe(true)
    const panel = wrapper.findComponent({ name: 'AiproxyObservabilityPanel' })
    expect(panel.exists()).toBe(true)
    expect(panel.props('filters').start).toBe('2026-12-20T00:00:00Z')
    wrapper.vm.onRefresh()
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.observabilityRefreshKey).toBe(1)
    expect(manager.get.mock.calls.some(call => call[0].id === 'overview')).toBe(false)
    wrapper.destroy()
  })
})
