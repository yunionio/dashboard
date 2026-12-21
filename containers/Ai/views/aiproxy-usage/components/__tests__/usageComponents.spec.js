import { shallowMount } from '@vue/test-utils'
import UsageHero from '../UsageHero.vue'
import UsageBreakdownCard from '../UsageBreakdownCard.vue'
import UsageCalendarHeatmap from '../UsageCalendarHeatmap.vue'
import UsageToolbar from '../UsageToolbar.vue'
import UsageTrendChart from '../UsageTrendChart.vue'
import UsageTokenBarChart from '../UsageTokenBarChart.vue'
import UsageBucketComposition from '../UsageBucketComposition.vue'
import AiproxyObservabilityPanel from '../AiproxyObservabilityPanel.vue'
import UsageRequestAreaChart from '../UsageRequestAreaChart.vue'
import UsageApiKeyDistribution from '../UsageApiKeyDistribution.vue'
import { OTHER_COLOR, USAGE_COLORS, colorForIndex } from '../../utils/usageColors'
jest.mock('@/components/DateTime', () => ({ name: 'DateTime', render (h) { return h('div') } }))
jest.mock('@Ai/components/AiproxyRequestRecordTable', () => ({ name: 'AiproxyRequestRecordTable', render (h) { return h('div') } }), { virtual: true })
jest.mock('@Ai/components/AiproxyHealthEventTable', () => ({ name: 'AiproxyHealthEventTable', render (h) { return h('div') } }), { virtual: true })
jest.mock('../AiproxyObservabilityFilterBar.vue', () => ({ name: 'AiproxyObservabilityFilterBar', render (h) { return h('div') } }))
jest.mock('@/components/Uchart', () => ({ name: 'Uchart', render (h) { return h('div') } }))

const LABELS = {
  'aice.aiproxy.usage.api_key_detail_unavailable': '当前后端暂未返回供应商/模型明细',
  'aice.aiproxy.usage.share_of_key': '占该 API Key',
  'aice.aiproxy.usage.collapse_detail': '收起明细',
  'aice.aiproxy.usage.expand_detail': '展开明细',
  'aice.aiproxy.usage.stack_by_model': '按模型',
  'aice.aiproxy.usage.stack_by_provider': '按供应商',
  'aice.aiproxy.usage.api_key_distribution': 'API Key 用量分布',
  'aice.aiproxy.usage.request_count': '请求数',
  'aice.aiproxy.usage.request_count_short': '请求数',
  'aice.aiproxy.usage.token_count': '总 Token 数',
  'aice.aiproxy.usage.cache_hit_rate': '缓存命中率',
  'aice.aiproxy.usage.cached_tokens': '缓存 Tokens',
  'aice.aiproxy.usage.avg_latency': '平均延迟',
  'aice.aiproxy.usage.avg_latency_short': '平均延迟',
  'aice.aiproxy.usage.input_token_short': '输入 Token',
  'aice.aiproxy.usage.output_token_short': '输出 Token',
  'aice.aiproxy.usage.success_rate_short': '成功率',
  'aice.aiproxy.usage.failed': '失败',
  'aice.aiproxy.usage.success': '成功',
  'aice.aiproxy.usage.provider': '供应商',
  'aice.aiproxy.usage.model': '模型',
  'aice.aiproxy.usage.api_key': 'API Key',
  'aice.aiproxy.usage.auth_source': '鉴权来源',
  'aice.aiproxy.usage.composition': '构成分析',
  'aice.aiproxy.usage.heatmap': '活跃度热力图',
  'aice.aiproxy.usage.heatmap_less': '少',
  'aice.aiproxy.usage.heatmap_more': '多',
  'aice.aiproxy.usage.heatmap_total': '总计',
  'aice.aiproxy.usage.heatmap_active_days': '活跃天数',
  'aice.aiproxy.usage.heatmap_current_streak': '当前连续',
  'aice.aiproxy.usage.heatmap_longest_streak': '最长连续',
  'aice.aiproxy.usage.heatmap_prev': '上一周期',
  'aice.aiproxy.usage.heatmap_next': '下一周期',
  'aice.aiproxy.usage.heatmap_latest': '最近一年',
  'aice.aiproxy.usage.heatmap_truncated': '数据不完整',
  'aice.aiproxy.usage.heatmap_retry': '重试',
  'aice.aiproxy.usage.heatmap_best_day': '最活跃日',
  'aice.aiproxy.usage.heatmap_daily_average': '活跃日均值',
  'aice.aiproxy.usage.provider_unattributed': '未匹配供应商',
  'aice.aiproxy.usage.provider_deleted': '已删除',
  'aice.aiproxy.usage.metric_token_count': 'Token 数',
  'aice.aiproxy.usage.no_events': '暂无数据',
  'aice.aiproxy.usage.chart_request_trend': '请求趋势',
  'aice.aiproxy.usage.chart_token_trend': 'Token 趋势',
  'aice.aiproxy.usage.request_success_rate': '请求成功率',
  'aice.aiproxy.usage.input_tokens': '输入 Tokens',
  'aice.aiproxy.usage.output_tokens': '输出 Tokens',
  'aice.aiproxy.usage.range_past_1h': '近 1 小时',
  'aice.aiproxy.usage.range_past_6h': '近 6 小时',
  'aice.aiproxy.usage.range_past_12h': '近 12 小时',
  'aice.aiproxy.usage.range_24h': '近 24 小时',
  'aice.aiproxy.usage.range_today': '今天',
  'aice.aiproxy.usage.range_7d': '近 7 天',
  'aice.aiproxy.usage.range_30d': '近 30 天',
  'aice.aiproxy.usage.range_custom': '自定义',
  'aice.aiproxy.usage.result_all': '全部',
  'aice.aiproxy.usage.result_success': '成功',
  'aice.aiproxy.usage.result_failed': '失败',
  'aice.aiproxy.usage.source': '来源',
  'aice.aiproxy.usage.result': '结果',
  'aice.aiproxy.usage.range': '时间范围',
  'aice.aiproxy.usage.select_period_composition': '所选时段构成',
  'aice.aiproxy.usage.select_bar_hint': '点击柱子查看该时段构成',
  'aice.aiproxy.usage.token_usage_title': 'Token 用量',
  'aice.aiproxy.usage.other': '其他',
  'aice.aiproxy.usage.share_in_provider': '占供应商',
  'aice.aiproxy.usage.breakdown_load_failed': '构成数据加载失败，已回退为总量柱状图',
  'aice.aiproxy.observability.reset': '重置',
  'common.tips.select': '请选择',
}

const mocks = {
  $t: key => LABELS[key] || key,
  $store: { getters: { scope: 'system' } },
  $moment: (value) => {
    const moment = require('moment')
    return moment(value)
  },
}

const STRINGS = {
  'a-spin': true,
  'a-button': true,
  'a-radio-group': true,
  'a-radio-button': true,
  'a-select': true,
  'a-select-option': true,
  'a-range-picker': true,
  uchart: true,
}

describe('aiproxy usage redesigned components', () => {
  it('renders hero metrics and emits metric selection', () => {
    const wrapper = shallowMount(UsageHero, {
      mocks,
      stubs: STRINGS,
      propsData: {
        overviewData: {
          summary: {
            request_count: 12,
            success_count: 10,
            failure_count: 2,
            token_count: 1234,
            input_tokens: 1000,
            output_tokens: 234,
            cached_tokens: 500,
            cache_rate: 0.5,
            avg_latency_ms: 1200,
          },
        },
        analysisData: {
          latency_diagnostics: { p50_latency_ms: 800, p95_latency_ms: 2400 },
        },
        activeMetric: 'requests',
      },
    })
    expect(wrapper.text()).toContain('请求数')
    expect(wrapper.text()).toContain('12')
    expect(wrapper.text()).toContain('50.0%')
    expect(wrapper.text()).toContain('1.20s')
    wrapper.findAll('.hero-card').at(1).trigger('click')
    expect(wrapper.emitted('update:metric')[0]).toEqual(['tokens'])
  })

  it('renders breakdown rows and emits row filter', () => {
    const wrapper = shallowMount(UsageBreakdownCard, {
      mocks,
      stubs: STRINGS,
      propsData: {
        overviewData: {
          service_health: [
            { provider: 'deepseek', provider_name: 'DeepSeek', model: 'm1', request_count: 3, success_count: 3, failure_count: 0, token_count: 30, avg_latency_ms: 100 },
          ],
        },
        analysisData: {},
        filters: {},
        dimension: 'provider',
      },
    })
    expect(wrapper.text()).toContain('DeepSeek')
    wrapper.find('tbody tr').trigger('click')
    expect(wrapper.emitted('apply-filter')[0]).toEqual([{ filters: { provider: 'deepseek' } }])
  })

  it('renders GitHub style calendar heatmap and emits custom day range', () => {
    const wrapper = shallowMount(UsageCalendarHeatmap, {
      mocks,
      stubs: STRINGS,
      propsData: {
        windowEnd: '2026-12-22',
        isLatestWindow: true,
        data: {
          days: [
            { date: '2026-12-20', request_count: 5, token_count: 50, success_count: 5, failure_count: 0 },
            { date: '2026-12-21', request_count: 2, token_count: 20, success_count: 1, failure_count: 1 },
            { date: '2026-12-22', request_count: 4, token_count: 40, success_count: 4, failure_count: 0 },
          ],
          truncated: false,
        },
        filters: { range: '30d' },
        valueKey: 'request_count',
      },
    })
    expect(wrapper.text()).toContain('活跃度热力图')
    expect(wrapper.findAll('.calendar-week').length).toBe(53)
    expect(wrapper.findAll('.calendar-cell').length).toBeGreaterThan(0)
    expect(wrapper.findAll('.calendar-cell.level-4').length).toBeGreaterThan(0)
    expect(wrapper.text()).toContain('活跃天数')
    expect(wrapper.text()).toContain('最活跃日')
    expect(wrapper.text()).toContain('2026-12-20')
    expect(wrapper.vm.bestDayText).toBe('5')
    expect(wrapper.vm.summary.total).toBe(11)
    expect(wrapper.text()).toContain('活跃日均值')
    const cell = wrapper.vm.calendar.weeks.flat().find(item => item && item.key === '2026-12-20')
    wrapper.vm.onCellClick(cell, {})
    const emitted = wrapper.emitted('select-range')[0][0]
    expect(emitted.range).toBe('custom')
    expect(require('moment')(emitted.start).format('YYYY-MM-DD')).toBe('2026-12-20')
    expect(require('moment')(emitted.end).format('YYYY-MM-DD')).toBe('2026-12-20')
    wrapper.vm.onCellClick(wrapper.vm.calendar.weeks.flat().find(item => item && item.key === '2026-12-22'), { shiftKey: true })
    const rangeEmitted = wrapper.emitted('select-range')[1][0]
    expect(require('moment')(rangeEmitted.start).format('YYYY-MM-DD')).toBe('2026-12-20')
    expect(require('moment')(rangeEmitted.end).format('YYYY-MM-DD')).toBe('2026-12-22')
    wrapper.vm.shiftWindow(1)
    expect(wrapper.emitted('shift-window')[0]).toEqual([1])
  })

  it('loads provider and model filter options with distinct request keys', async () => {
    const distinctCalls = []
    const manager = {
      get: jest.fn(() => Promise.resolve({ data: { overview: [{ id: 'vk-1', name: 'main-key' }], analysis: [] } })),
      getSpecific: jest.fn((req) => {
        distinctCalls.push(req)
        const field = req.params.field
        const data = field === 'provider'
          ? { provider: ['provider-a', 'provider-b'] }
          : field === 'model'
            ? { model: ['model-a', 'model-b'] }
            : { source: ['/v1/chat/completions'] }
        return Promise.resolve({ data })
      }),
    }
    function MockManager () { return manager }
    const wrapper = shallowMount(UsageToolbar, {
      mocks: { ...mocks, $Manager: MockManager },
      stubs: STRINGS,
      propsData: {
        filters: {
          range: '12h',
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
        },
      },
    })
    await wrapper.vm.$nextTick()
    await Promise.resolve()
    await Promise.resolve()
    expect(wrapper.vm.providerOptions).toEqual(['provider-a', 'provider-b'])
    expect(wrapper.vm.modelOptions).toEqual(['model-a', 'model-b'])
    expect(wrapper.vm.sourceOptions).toEqual(['/v1/chat/completions'])
    const keys = distinctCalls.map(call => call.params.$t)
    expect(keys).toEqual(expect.arrayContaining([
      'usage-distinct-provider',
      'usage-distinct-model',
      'usage-distinct-source',
    ]))
    expect(new Set(keys).size).toBe(3)
  })

  it('hides overview-only filters in timeOnly toolbar mode', () => {
    const manager = {
      get: jest.fn(() => Promise.resolve({ data: {} })),
      getSpecific: jest.fn(() => Promise.resolve({ data: {} })),
    }
    function MockManager () { return manager }
    const wrapper = shallowMount(UsageToolbar, {
      mocks: { ...mocks, $Manager: MockManager },
      stubs: STRINGS,
      propsData: {
        timeOnly: true,
        filters: {
          range: '12h',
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
        },
      },
    })
    expect(wrapper.find('.toolbar-filters').exists()).toBe(false)
    expect(manager.get).not.toHaveBeenCalled()
    expect(manager.getSpecific).not.toHaveBeenCalled()
  })

  it('uses the shared request records panel and unified time filter for events', async () => {
    const wrapper = shallowMount(AiproxyObservabilityPanel, {
      mocks,
      stubs: STRINGS,
      propsData: {
        tab: 'requests',
        filters: {
          range: 'custom',
          start: '2026-12-20T00:00:00Z',
          end: '2026-12-21T00:00:00Z',
        },
        refreshKey: 3,
      },
    })
    const panel = wrapper.findComponent({ name: 'AiproxyRequestRecordsPanel' })
    expect(panel.exists()).toBe(true)
    expect(panel.props('filters')).toEqual({
      range: 'custom',
      start: '2026-12-20T00:00:00Z',
      end: '2026-12-21T00:00:00Z',
    })
    expect(panel.props('refreshKey')).toBe(3)
    expect(panel.props('showTimeToolbar')).toBe(false)
    expect(wrapper.vm.eventParamsApplied.since).toBe('2026-12-20T00:00:00Z')
    expect(wrapper.vm.eventParamsApplied.until).toBe('2026-12-21T00:00:00Z')
    await wrapper.setProps({
      filters: {
        range: 'custom',
        start: '2026-12-22T00:00:00Z',
        end: '2026-12-23T00:00:00Z',
      },
    })
    expect(wrapper.vm.eventParamsApplied.since).toBe('2026-12-22T00:00:00Z')
    expect(wrapper.vm.eventParamsApplied.until).toBe('2026-12-23T00:00:00Z')
  })

  it('ignores the initial DateTime emit after an external range change', async () => {
    const manager = {
      get: jest.fn(() => Promise.resolve({ data: { overview: [], analysis: [] } })),
      getSpecific: jest.fn(() => Promise.resolve({ data: {} })),
    }
    function MockManager () { return manager }
    const baseFilters = {
      range: 'custom',
      start: '2026-12-20T00:00:00Z',
      end: '2026-12-21T00:00:00Z',
      timezone: '',
      api_key_id: '',
      api_key_label: '',
      model: '',
      provider: '',
      source: '',
      result: '',
      auth_index: '',
    }
    const wrapper = shallowMount(UsageToolbar, {
      mocks: { ...mocks, $Manager: MockManager },
      stubs: STRINGS,
      propsData: { filters: baseFilters },
    })
    await wrapper.vm.$nextTick()
    wrapper.vm.dateTimeReady = true
    wrapper.vm.ignoreDateTimeEmit = true
    wrapper.vm.$refs.dateTime.time = { dateMode: 'custom' }
    wrapper.vm.onDateParamsChange({ start: '2026-12-20T00:00:00Z', end: '2026-12-21T00:00:00Z' })
    expect(wrapper.emitted('update:filters')).toBeUndefined()
    wrapper.vm.ignoreDateTimeEmit = false
    wrapper.vm.$refs.dateTime.time = { dateMode: 'custom' }
    wrapper.vm.onDateParamsChange({ start: '2026-12-20T00:00:00.000Z', end: '2026-12-21T00:00:00.000Z' })
    expect(wrapper.emitted('update:filters')).toBeUndefined()
    const optionsCallsBefore = manager.get.mock.calls.length + manager.getSpecific.mock.calls.length
    await wrapper.setProps({
      filters: {
        ...baseFilters,
        start: '2026-12-22T00:00:00Z',
        end: '2026-12-23T00:00:00Z',
      },
    })
    expect(manager.get.mock.calls.length + manager.getSpecific.mock.calls.length).toBe(optionsCallsBefore)
  })

  it('drops duplicate heatmap filters and keeps hover cells lightweight', async () => {
    const wrapper = shallowMount(UsageCalendarHeatmap, {
      mocks,
      stubs: STRINGS,
      propsData: {
        windowEnd: '2026-12-22',
        data: {
          days: [{ date: '2026-12-20', request_count: 5, token_count: 50, success_count: 5, failure_count: 0 }],
        },
        filters: { range: 'custom', start: '2026-12-19T16:00:00Z', end: '2026-12-20T15:59:59Z' },
        valueKey: 'request_count',
      },
    })
    const cell = wrapper.vm.calendar.weeks.flat().find(item => item && item.key === '2026-12-20')
    expect(cell.date).toBeUndefined()
    expect(wrapper.vm.isSelected(cell)).toBe(true)
    wrapper.vm.onCellEnter(cell, {})
    expect(wrapper.vm.hoverCell.key).toBe('2026-12-20')
    expect(wrapper.vm.hoverCell.date).toBeUndefined()
  })

  it('shows deleted and unattributed providers instead of unknown', () => {
    const wrapper = shallowMount(UsageBreakdownCard, {
      mocks,
      stubs: STRINGS,
      propsData: {
        overviewData: {},
        analysisData: {
          ai_provider_composition: [
            { id: 'p-del', name: 'OpenCode-Go', provider: 'opencode-go', provider_id: 'p-del', provider_name: 'OpenCode-Go', provider_deleted: true, request_count: 2, token_count: 20, children: [{ id: 'p-del\u0000m1', name: 'deepseek-v4.1-flash', model: 'deepseek-v4.1-flash', provider: 'opencode-go', provider_id: 'p-del', provider_name: 'OpenCode-Go', provider_deleted: true, token_count: 20, request_count: 2, label: 'OpenCode-Go / deepseek-v4.1-flash' }] },
            { id: '__unattributed__', name: '未匹配供应商', provider: '__unattributed__', provider_id: '__unattributed__', provider_name: '未匹配供应商', request_count: 1, token_count: 10, children: [{ id: '__unattributed__\u0000m2', name: 'opencode-test', model: 'opencode-test', provider: '__unattributed__', provider_id: '__unattributed__', provider_name: '未匹配供应商', token_count: 10, request_count: 1, label: '未匹配供应商 / opencode-test' }] },
          ],
        },
        filters: {},
        dimension: 'provider',
      },
    })
    expect(wrapper.text()).toContain('OpenCode-Go (已删除)')
    expect(wrapper.text()).toContain('未匹配供应商')
    expect(wrapper.text()).not.toContain('unknown')
    wrapper.vm.applyRow(wrapper.vm.items[1])
    expect(wrapper.emitted('apply-filter')[0]).toEqual([{ filters: { provider: '__unattributed__' } }])
  })

  it('renders toolbar controls and emits filter updates', () => {
    const manager = {
      get: jest.fn(() => Promise.resolve({ data: { overview: [{ id: 'vk-1', name: 'main-key' }], analysis: [] } })),
      getSpecific: jest.fn(() => Promise.resolve({ data: { model: ['m1'], provider: ['deepseek'], source: ['/v1'] } })),
    }
    function MockManager () { return manager }
    const wrapper = shallowMount(UsageToolbar, {
      mocks: { ...mocks, $Manager: MockManager },
      stubs: STRINGS,
      propsData: {
        filters: {
          range: '24h',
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
        },
      },
    })
    wrapper.vm.updateField('provider', 'deepseek')
    expect(wrapper.emitted('update:filters')[0][0].provider).toBe('deepseek')
    wrapper.vm.dateTimeReady = true
    wrapper.vm.$refs.dateTime.time = { dateMode: '6h' }
    wrapper.vm.onDateParamsChange({})
    const payload = wrapper.emitted('update:filters')[1][0]
    expect(payload.range).toBe('6h')
    expect(payload.start).toBeTruthy()
    expect(payload.end).toBeTruthy()
    wrapper.vm.$refs.dateTime.time = { dateMode: 'custom' }
    wrapper.vm.onDateParamsChange({ start: '2026-12-01T00:00:00Z', end: '2026-12-02T00:00:00Z' })
    const customPayload = wrapper.emitted('update:filters')[2][0]
    expect(customPayload.range).toBe('custom')
    expect(customPayload.start).toBe('2026-12-01T00:00:00Z')
    expect(customPayload.end).toBe('2026-12-02T00:00:00Z')
  })

  it('renders trend chart with metric toggle', () => {
    const wrapper = shallowMount(UsageTrendChart, {
      mocks,
      stubs: STRINGS,
      propsData: {
        metric: 'requests',
        series: [
          { timestamp: '2026-12-23T10:00:00Z', request_count: 2, success_count: 2, failure_count: 0 },
          { timestamp: '2026-12-23T11:00:00Z', request_count: 1, success_count: 0, failure_count: 1 },
        ],
        filters: { range: 'custom', start: '2026-12-23T10:00:00Z', end: '2026-12-23T11:00:00Z' },
      },
    })
    expect(wrapper.text()).toContain('请求趋势')
    expect(wrapper.vm.metricOptions.map(item => item.value)).toEqual(['tokens', 'requests'])
    expect(wrapper.findComponent({ name: 'AiproxyUsageRequestAreaChart' }).exists()).toBe(true)
    wrapper.vm.onMetricChange({ target: { value: 'tokens' } })
    expect(wrapper.emitted('update:metric')[0]).toEqual(['tokens'])
  })

  it('renders request count area chart with failure area and success rate', () => {
    const wrapper = shallowMount(UsageRequestAreaChart, {
      mocks,
      stubs: { ...STRINGS, 'e-chart': true },
      propsData: {
        series: [
          { timestamp: '2026-12-23T10:00:00Z', request_count: 12, success_count: 10, failure_count: 2 },
          { timestamp: '2026-12-23T11:00:00Z', request_count: 2, success_count: 2, failure_count: 0 },
        ],
        filters: { range: 'custom', start: '2026-12-23T10:00:00Z', end: '2026-12-23T12:00:00Z' },
      },
    })
    expect(wrapper.vm.totalText).toBe('14')
    expect(wrapper.vm.chartData.points.length).toBe(3)
    expect(wrapper.vm.chartOptions.series.length).toBe(2)
    expect(wrapper.vm.chartOptions.series[0].type).toBe('line')
    expect(wrapper.vm.chartOptions.series[0].areaStyle).toBeTruthy()
    expect(wrapper.vm.chartOptions.series[1].type).toBe('line')
    expect(wrapper.vm.chartOptions.series[1].areaStyle).toBeTruthy()
    expect(wrapper.vm.chartOptions.series[1].lineStyle.color).toBe('#FF4D4F')
    expect(wrapper.vm.chartOptions.series[1].data[0][1]).toBe(2)
    expect(wrapper.text()).toContain('失败')
    expect(wrapper.vm.chartOptions.yAxis.minInterval).toBe(1)
    const tooltip = wrapper.vm.chartOptions.tooltip.formatter([{ dataIndex: 0 }])
    expect(tooltip).toContain('请求数: 12')
    expect(tooltip).toContain('成功: 10')
    expect(tooltip).toContain('失败: 2')
    expect(tooltip).toContain('成功率: <b>83.3%</b>')
  })

  it('emits selected bucket on token bar click', () => {
    const buckets = [
      { key: '1', label: '10:00', tooltipLabel: '2026-12-23 10:00', rangeLabel: '2026-12-23 10:00 ~ 11:00', start: '2026-12-23T10:00:00Z', end: '2026-12-23T11:00:00Z', token_count: 10, input_tokens: 6, output_tokens: 4, request_count: 2 },
      { key: '2', label: '11:00', tooltipLabel: '2026-12-23 11:00', rangeLabel: '2026-12-23 11:00 ~ 12:00', start: '2026-12-23T11:00:00Z', end: '2026-12-23T12:00:00Z', token_count: 20, input_tokens: 12, output_tokens: 8, request_count: 3 },
    ]
    const wrapper = shallowMount(UsageTokenBarChart, {
      mocks,
      stubs: { ...STRINGS, 'e-chart': true },
      propsData: { buckets, selectedKey: '1' },
    })
    expect(wrapper.text()).toContain('点击柱子查看该时段构成')
    wrapper.vm.onChartClick({ dataIndex: 1 })
    expect(wrapper.emitted('select-bucket')[0][0].key).toBe('2')
  })

  it('renders selected bucket composition and emits dimension filter', async () => {
    const wrapper = shallowMount(UsageBucketComposition, {
      mocks,
      stubs: STRINGS,
      propsData: {
        bucket: { key: '1', rangeLabel: '2026-12-23 10:00 ~ 11:00' },
        dimension: 'provider',
        categoryColors: { p1: '#123456' },
        data: {
          summary: { token_count: 100 },
          ai_provider_composition: [
            { id: 'p1', name: 'DeepSeek', token_count: 60, request_count: 2 },
            { id: 'p2', name: 'Moonshot', token_count: 40, request_count: 1 },
          ],
          model_composition: [{ id: 'deepseek-v4', name: 'deepseek-v4', token_count: 60, request_count: 2 }],
          api_key_composition: [{ id: 'vk1', name: 'main-key', token_count: 40, request_count: 1 }],
        },
      },
    })
    expect(wrapper.text()).toContain('所选时段构成')
    expect(wrapper.text()).toContain('DeepSeek')
    expect(wrapper.text()).toContain('60.0%')
    expect(wrapper.vm.chartOptions.series[0].type).toBe('pie')
    expect(wrapper.vm.chartOptions.series[0].data.length).toBe(2)
    expect(wrapper.vm.chartOptions.series[0].data[0].value).toBe(60)
    expect(wrapper.vm.chartOptions.series[0].data[0].itemStyle.color).toBe('#123456')
    expect(wrapper.findComponent({ name: 'a-radio-group' }).exists()).toBe(false)
    await wrapper.setProps({ dimension: 'model' })
    wrapper.find('.comp-row').trigger('click')
    expect(wrapper.emitted('apply-filter')[0]).toEqual([{ filters: { model: 'deepseek-v4' } }])
  })

  it('renders API key distribution with provider/model stacking and drilldown filters', async () => {
    const data = {
      api_key_composition: [
        {
          id: 'vk1',
          name: 'lzx-test',
          token_count: 100,
          request_count: 5,
          children: [
            {
              id: 'p1',
              provider: 'deepseek',
              provider_id: 'p1',
              provider_name: 'Provider A',
              token_count: 70,
              request_count: 4,
              children: [
                { name: 'deepseek-v4', model: 'deepseek-v4', provider: 'deepseek', provider_id: 'p1', provider_name: 'Provider A', token_count: 50, request_count: 3 },
                { name: 'deepseek-chat', model: 'deepseek-chat', provider: 'deepseek', provider_id: 'p1', provider_name: 'Provider A', token_count: 20, request_count: 1 },
              ],
            },
            {
              id: 'p2',
              provider: 'opencode',
              provider_id: 'p2',
              provider_name: 'Provider B',
              provider_deleted: true,
              token_count: 30,
              request_count: 1,
              children: [
                { name: 'opencode-test', model: 'opencode-test', provider: 'opencode', provider_id: 'p2', provider_name: 'Provider B', provider_deleted: true, token_count: 30, request_count: 1 },
              ],
            },
          ],
        },
      ],
    }
    const wrapper = shallowMount(UsageApiKeyDistribution, {
      mocks,
      stubs: STRINGS,
      propsData: { data, filters: {} },
    })
    expect(wrapper.text()).toContain('API Key 用量分布')
    expect(wrapper.text()).toContain('lzx-test')
    expect(wrapper.vm.rows[0].segments.length).toBe(2)
    expect(wrapper.vm.rows[0].segments[0].share).toBeCloseTo(0.7, 6)
    expect(wrapper.vm.rows[0].segments[1].label).toContain('Provider B (已删除)')
    expect(wrapper.vm.rows[0].color).toBe('#1890FF')
    expect(wrapper.vm.segmentStyle(wrapper.vm.rows[0].segments[0]).background).toBe('#1890FF')
    expect(wrapper.vm.segmentStyle(wrapper.vm.rows[0].segments[1]).background).not.toBe('#1890FF')
    expect(wrapper.vm.segmentStyle(wrapper.vm.rows[0].segments[1]).background).toBe(wrapper.vm.shadeColor('#1890FF', 1))
    expect(wrapper.findAll('.key-segment').at(0).attributes('style')).toContain('width: 70')
    expect(wrapper.vm.barFillStyle(wrapper.vm.rows[0])).toEqual({ width: '100.000%' })
    expect(wrapper.find('.key-bar-fill').attributes('style')).toContain('width: 100.000%')
    wrapper.findAll('.key-segment').at(0).trigger('click')
    expect(wrapper.emitted('apply-filter')[0]).toEqual([{ filters: { api_key_id: 'vk1', provider: 'deepseek' } }])
    wrapper.findAll('.key-segment').at(1).trigger('click')
    expect(wrapper.emitted('apply-filter')[1]).toEqual([{ filters: { api_key_id: 'vk1', provider: 'opencode' } }])
    wrapper.vm.onStackModeChange({ target: { value: 'model' } })
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.rows[0].segments.length).toBe(3)
    expect(wrapper.vm.rows[0].segments.map(item => item.label)).toEqual([
      'Provider A / deepseek-v4',
      'Provider B (已删除) / opencode-test',
      'Provider A / deepseek-chat',
    ])
    wrapper.vm.toggleExpanded(wrapper.vm.rows[0])
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('deepseek-v4')
    wrapper.findAll('.model-row').at(0).trigger('click')
    expect(wrapper.emitted('apply-filter')[2]).toEqual([{ filters: { api_key_id: 'vk1', provider: 'deepseek', model: 'deepseek-v4' } }])
    wrapper.find('.key-title-wrap').trigger('click')
    expect(wrapper.emitted('apply-filter')[3]).toEqual([{ filters: { api_key_id: 'vk1' } }])
  })

  it('uses a distinct medium-saturation palette for usage categories', () => {
    expect(new Set(USAGE_COLORS).size).toBe(USAGE_COLORS.length)
    expect(USAGE_COLORS.slice(0, 3)).toEqual(['#1890FF', '#13C2C2', '#52C41A'])
    expect(USAGE_COLORS.length).toBeGreaterThanOrEqual(12)
    expect(colorForIndex(USAGE_COLORS.length)).toBe(OTHER_COLOR)
  })

  it('assigns distinct colors to different API keys', () => {
    const wrapper = shallowMount(UsageApiKeyDistribution, {
      mocks,
      stubs: STRINGS,
      propsData: {
        data: {
          api_key_composition: [
            { id: 'key-a', name: 'key-a', token_count: 100, request_count: 2, children: [{ provider: 'p1', provider_name: 'Provider A', token_count: 100, children: [] }] },
            { id: 'key-b', name: 'key-b', token_count: 80, request_count: 2, children: [{ provider: 'p1', provider_name: 'Provider A', token_count: 80, children: [] }] },
            { id: 'key-c', name: 'key-c', token_count: 60, request_count: 2, children: [{ provider: 'p1', provider_name: 'Provider A', token_count: 60, children: [] }] },
          ],
        },
        filters: {},
      },
    })
    const colors = wrapper.vm.rows.map(row => row.color)
    expect(new Set(colors).size).toBe(3)
    expect(wrapper.findAll('.key-dot').length).toBe(3)
    expect(wrapper.vm.barFillStyle(wrapper.vm.rows[0]).width).toBe('41.667%')
    expect(wrapper.vm.barFillStyle(wrapper.vm.rows[1]).width).toBe('33.333%')
    expect(wrapper.vm.barFillStyle(wrapper.vm.rows[2]).width).toBe('25.000%')
    expect(wrapper.findAll('.key-bar-fill').at(0).attributes('style')).toContain('width: 41.667%')
  })

  it('shows an explicit hint instead of empty expansion when backend lacks API key children', async () => {
    const wrapper = shallowMount(UsageApiKeyDistribution, {
      mocks,
      stubs: STRINGS,
      propsData: {
        data: { api_key_composition: [{ id: 'vk1', name: 'lzx-test', token_count: 100, request_count: 5 }] },
        filters: {},
      },
    })
    expect(wrapper.text()).toContain('lzx-test')
    expect(wrapper.text()).toContain('当前后端暂未返回供应商/模型明细')
    expect(wrapper.text()).not.toContain('展开明细')
    expect(wrapper.find('.key-detail').exists()).toBe(false)
    wrapper.vm.toggleExpanded(wrapper.vm.rows[0])
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.key-detail').exists()).toBe(false)
  })

  it('renders stacked token bars with top categories and other share', () => {
    const bucketKey = String(new Date('2026-12-23T10:00:00Z').getTime())
    const buckets = [
      { key: bucketKey, label: '10:00', tooltipLabel: '2026-12-23 10:00', rangeLabel: '10:00 ~ 11:00', start: '2026-12-23T10:00:00Z', end: '2026-12-23T11:00:00Z', token_count: 100, input_tokens: 70, output_tokens: 30, request_count: 2 },
    ]
    const items = Array.from({ length: 7 }, (_, i) => ({
      id: `p${i}`,
      name: `Provider ${i}`,
      token_count: 100 - i * 10,
    }))
    // normalize total to 100 so shares are deterministic
    const sum = items.reduce((total, item) => total + item.token_count, 0)
    items.forEach(item => { item.token_count = (item.token_count / sum) * 100 })
    const wrapper = shallowMount(UsageTokenBarChart, {
      mocks,
      stubs: { ...STRINGS, 'e-chart': true },
      propsData: {
        buckets,
        selectedKey: bucketKey,
        dimension: 'provider',
        categoryColors: { p0: '#123456' },
        breakdown: {
          dimension: 'provider',
          buckets: [{ timestamp: '2026-12-23T10:00:00Z', token_count: 100, items }],
        },
      },
    })
    expect(wrapper.vm.stackedData.categories.length).toBe(7)
    expect(wrapper.vm.stackedData.categories[0].label).toBe('Provider 0')
    expect(wrapper.vm.stackedData.categories[6].label).toBe('其他')
    expect(wrapper.vm.stackedData.categoryTotals[0].share).toBeGreaterThan(0)
    expect(wrapper.vm.stackedData.categoryTotals[0].color).toBe('#123456')
    const shareSum = wrapper.vm.stackedData.categoryTotals.reduce((sum, item) => sum + item.share, 0)
    expect(shareSum).toBeCloseTo(1, 6)
    expect(wrapper.text()).toContain('Provider 0')
    expect(wrapper.text()).toContain('其他')
    expect(wrapper.vm.chartOptions.series.length).toBe(7)
    expect(wrapper.vm.chartOptions.series[0].stack).toBe('token')
    wrapper.vm.onDimensionChange({ target: { value: 'model' } })
    expect(wrapper.emitted('update:dimension')[0]).toEqual(['model'])
  })

  it('formats tiny positive shares without showing 0.0%', async () => {
    const wrapper = shallowMount(UsageBucketComposition, {
      mocks,
      stubs: STRINGS,
      propsData: {
        bucket: { key: '1', rangeLabel: '2026-12-23 10:00 ~ 11:00' },
        dimension: 'provider',
        data: {
          ai_provider_composition: [
            { id: 'p1', name: 'Big', token_count: 999999 },
            { id: 'p2', name: 'Tiny', token_count: 1 },
          ],
        },
      },
    })
    expect(wrapper.text()).toContain('100.0%')
    expect(wrapper.text()).toContain('<0.1%')
    expect(wrapper.text()).not.toContain('· 0.0%')
    await wrapper.setProps({ dimension: 'model' })
    expect(wrapper.text()).toContain('暂无数据')
  })

  it('shows provider model labels and provider nested model shares', async () => {
    const wrapper = shallowMount(UsageBucketComposition, {
      mocks,
      stubs: STRINGS,
      propsData: {
        bucket: { key: '1', rangeLabel: '2026-12-23 10:00 ~ 11:00' },
        dimension: 'provider',
        data: {
          ai_provider_composition: [{
            id: 'p1',
            name: 'Provider A',
            provider: 'provider-a',
            provider_name: 'Provider A',
            token_count: 100,
            request_count: 2,
            children: [
              { id: 'p1\x00m1', name: 'deepseek-v4', model: 'deepseek-v4', label: 'Provider A / deepseek-v4', provider: 'provider-a', provider_name: 'Provider A', token_count: 70, request_count: 1 },
              { id: 'p1\x00m2', name: 'deepseek-chat', model: 'deepseek-chat', label: 'Provider A / deepseek-chat', provider: 'provider-a', provider_name: 'Provider A', token_count: 30, request_count: 1 },
            ],
          }],
          model_composition: [
            { id: 'p1\x00deepseek-v4', name: 'deepseek-v4', model: 'deepseek-v4', label: 'Provider A / deepseek-v4', provider: 'provider-a', provider_name: 'Provider A', token_count: 70, request_count: 1 },
            { id: 'p2\x00deepseek-v4', name: 'deepseek-v4', model: 'deepseek-v4', label: 'Provider B / deepseek-v4', provider: 'provider-b', provider_name: 'Provider B', token_count: 30, request_count: 1 },
          ],
        },
      },
    })
    expect(wrapper.text()).toContain('Provider A')
    expect(wrapper.findAll('.comp-row-child').length).toBe(2)
    expect(wrapper.text()).toContain('70.0%')
    expect(wrapper.text()).toContain('30.0%')
    wrapper.findAll('.comp-row-child').at(1).trigger('click')
    expect(wrapper.emitted('apply-filter')[0]).toEqual([{ filters: { provider: 'provider-a', model: 'deepseek-chat' } }])
    await wrapper.setProps({ dimension: 'model' })
    expect(wrapper.text()).toContain('Provider A / deepseek-v4')
    expect(wrapper.text()).toContain('Provider B / deepseek-v4')
    wrapper.findAll('.comp-row').at(0).trigger('click')
    expect(wrapper.emitted('apply-filter')[1]).toEqual([{ filters: { provider: 'provider-a', model: 'deepseek-v4' } }])
  })

  it('shows nested model shares within provider in breakdown card', async () => {
    const wrapper = shallowMount(UsageBreakdownCard, {
      mocks,
      stubs: STRINGS,
      propsData: {
        overviewData: {},
        analysisData: {
          ai_provider_composition: [{
            id: 'p1',
            name: 'Provider A',
            provider: 'provider-a',
            provider_name: 'Provider A',
            request_count: 4,
            success_count: 4,
            failure_count: 0,
            token_count: 100,
            children: [
              { id: 'p1m1', name: 'deepseek-v4', model: 'deepseek-v4', label: 'Provider A / deepseek-v4', provider: 'provider-a', provider_name: 'Provider A', request_count: 3, success_count: 3, failure_count: 0, token_count: 70 },
              { id: 'p1m2', name: 'deepseek-chat', model: 'deepseek-chat', label: 'Provider A / deepseek-chat', provider: 'provider-a', provider_name: 'Provider A', request_count: 1, success_count: 1, failure_count: 0, token_count: 30 },
            ],
          }],
          model_composition: [
            { id: 'p1m1', name: 'deepseek-v4', model: 'deepseek-v4', label: 'Provider A / deepseek-v4', provider: 'provider-a', provider_name: 'Provider A', request_count: 3, success_count: 3, token_count: 70 },
            { id: 'p2m1', name: 'deepseek-v4', model: 'deepseek-v4', label: 'Provider B / deepseek-v4', provider: 'provider-b', provider_name: 'Provider B', request_count: 1, success_count: 1, token_count: 30 },
          ],
        },
        filters: {},
        dimension: 'provider',
      },
    })
    expect(wrapper.text()).toContain('Provider A')
    expect(wrapper.text()).toContain('Provider A / deepseek-v4')
    expect(wrapper.text()).toContain('75.0%')
    expect(wrapper.text()).toContain('25.0%')
    wrapper.findAll('tbody tr').at(1).trigger('click')
    expect(wrapper.emitted('apply-filter')[0]).toEqual([{ filters: { provider: 'provider-a', model: 'deepseek-v4' } }])
    await wrapper.setProps({ dimension: 'model' })
    expect(wrapper.text()).toContain('Provider B / deepseek-v4')
  })

  it('shows provider model breakdown in token chart tooltip and legend', () => {
    const bucketKey = String(new Date('2026-12-23T10:00:00Z').getTime())
    const buckets = [
      { key: bucketKey, label: '10:00', tooltipLabel: '2026-12-23 10:00', rangeLabel: '10:00 ~ 11:00', start: '2026-12-23T10:00:00Z', end: '2026-12-23T11:00:00Z', token_count: 100, input_tokens: 70, output_tokens: 30, request_count: 2 },
    ]
    const wrapper = shallowMount(UsageTokenBarChart, {
      mocks,
      stubs: { ...STRINGS, 'e-chart': true },
      propsData: {
        buckets,
        selectedKey: bucketKey,
        dimension: 'provider',
        breakdown: {
          dimension: 'provider',
          buckets: [{
            timestamp: '2026-12-23T10:00:00Z',
            token_count: 100,
            items: [{
              id: 'p1',
              name: 'Provider A',
              label: 'Provider A',
              provider: 'provider-a',
              token_count: 100,
              children: [
                { id: 'p1m1', name: 'deepseek-v4', label: 'Provider A / deepseek-v4', token_count: 70 },
                { id: 'p1m2', name: 'deepseek-chat', label: 'Provider A / deepseek-chat', token_count: 30 },
              ],
            }],
          }],
        },
      },
    })
    const category = wrapper.vm.stackedData.categoryTotals[0]
    expect(category.children.map(item => item.label)).toEqual(['deepseek-v4', 'deepseek-chat'])
    expect(wrapper.vm.legendTooltip(category)).toContain('deepseek-v4: 70.0%')
    const tooltip = wrapper.vm.chartOptions.tooltip.formatter([{ dataIndex: 0 }])
    expect(tooltip).toContain('Provider A: 100 (100.0%)')
    expect(tooltip).toContain('deepseek-v4: 70 (70.0%)')
  })
})
