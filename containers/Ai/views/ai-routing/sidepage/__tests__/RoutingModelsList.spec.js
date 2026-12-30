import { shallowMount } from '@vue/test-utils'
import RoutingModelsList from '../RoutingModelsList.vue'

const mockPerformAction = jest.fn()

jest.mock('@/components/PageList/Actions', () => ({ name: 'PageListActions', render: h => h('div') }), { virtual: true })
jest.mock('@/utils/manager', () => ({
  Manager: jest.fn().mockImplementation(() => ({
    performAction: (...args) => mockPerformAction(...args),
    list: jest.fn().mockResolvedValue({ data: { data: [] } }),
  })),
}), { virtual: true })
jest.mock('@/mixins/windows', () => ({
  name: 'WindowsMixinMock',
  methods: { createDialog: jest.fn() },
}), { virtual: true })
jest.mock('@/mixins/list', () => ({
  name: 'ListMixinMock',
  methods: {
    refresh () {
      return this.list.fetchData()
    },
  },
}), { virtual: true })
jest.mock('@Ai/mixins/aiproxyLlmLinkListMixin', () => ({
  name: 'AiproxyLlmLinkListMixinMock',
  methods: {
    enrichRowsWithAiModelLinks: jest.fn().mockResolvedValue(),
    syncAiModelNamesForList: jest.fn(),
    syncAiproxyLlmLinkNamesForList: jest.fn(),
  },
}), { virtual: true })
jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxyResourceScope: () => 'system',
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyLlmLinkColumns', () => ({
  getAiModelLinkColumn: () => ({ field: 'ai_model_id', title: 'model' }),
  getAiProviderLinkColumn: () => ({ field: 'ai_provider_id', title: 'provider' }),
}), { virtual: true })
jest.mock('@Ai/utils/aiProviderKind', () => ({
  fetchRoutingModelsForRouting: jest.fn().mockResolvedValue([]),
}), { virtual: true })
jest.mock('@Ai/utils/aiModelNames', () => ({
  fetchAiModelBriefMap: jest.fn().mockResolvedValue({
    m1: { id: 'm1', name: 'Model A', model_key: 'model-a', providerId: 'p1', providerName: 'Provider A', providerKey: 'provider-a' },
    m2: { id: 'm2', name: 'Model B', model_key: 'model-b', providerId: 'p2', providerName: 'Provider B', providerKey: 'provider-b' },
  }),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyClientModelId', () => ({
  listClientModelIdForEntry: () => 'client-model-id',
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyEnabledActions', () => ({
  getAiproxyBatchEnabledActions: () => [],
  getAiproxyRowEnabledActions: () => [],
}), { virtual: true })
jest.mock('@/utils/common/tableColumn', () => ({
  getEnabledTableColumn: ({ title = 'enabled' } = {}) => ({ field: 'enabled', title }),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyRouteStats', () => jest.requireActual('../../../../utils/aiproxyRouteStats'), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  errorClassLabel: value => value || '',
  extractAiproxyError: error => (error && error.message) || '',
  formatMicros: value => String(value || 0),
  unwrapAiproxyActionData: (res, key) => {
    const body = (res && res.data) || res || {}
    return key && body[key] ? body[key] : body
  },
}), { virtual: true })

function mountList () {
  const list = {
    loading: false,
    data: {},
    selectedItems: [],
    fetchData: jest.fn(),
  }
  const wrapper = shallowMount(RoutingModelsList, {
    propsData: {
      id: 'routing-models-list',
      data: {
        id: 'route-1',
        model_key: 'refact',
        routing_models: [
          { id: 't1', ai_model_id: 'm1', priority: 100, weight: 1, enabled: true },
          { id: 't2', ai_model_id: 'm2', priority: 100, weight: 1, enabled: true },
        ],
      },
      detailOnManager: jest.fn(),
    },
    mocks: {
      $t: key => key,
      $list: {
        createList: (vm, options) => Object.assign(list, { fetchDataCb: options.fetchDataCb }),
      },
    },
    stubs: {
      'page-list': true,
      'a-alert': true,
      'a-radio-group': true,
      'a-radio-button': true,
      'a-button': true,
      'a-empty': true,
      'a-tag': true,
      'a-tooltip': true,
      'a-icon': true,
      'a-table': true,
    },
  })
  return { wrapper, list }
}

function renderVNode (vnode) {
  return shallowMount({
    render: () => vnode,
  })
}

describe('RoutingModelsList merged targets and traffic', () => {
  beforeEach(() => {
    mockPerformAction.mockReset().mockResolvedValue({
      data: {
        ai_routing: {
          route_id: 'route-1',
          total_requests: 4,
          total_successes: 4,
          targets: [
            { target_id: 't1', requests: 3, successes: 3, failures: 0, share: 75, attempts: 3, attempt_successes: 2, attempt_failures: 1, skipped_count: 1, fallback_count: 1, uncached_input_tokens: 10, cached_read_tokens: 5, cache_write_tokens: 2, output_tokens: 3, reasoning_tokens: 1, enabled: true, health_status: 'available' },
            { target_id: 't2', requests: 1, successes: 1, failures: 0, share: 25, attempts: 1, attempt_successes: 1, attempt_failures: 0, enabled: true, health_status: 'unavailable', health_reason: 'credential_invalid: HTTP 401: invalid api key' },
            { target_id: 'old-target', model_key: 'old-model', provider_name: 'old-provider', requests: 2, successes: 2, share: 33, is_history_only: true },
          ],
        },
      },
    })
  })

  it('merges target config and traffic into unified rows and separates history targets', async () => {
    const { wrapper } = mountList()
    const response = {
      data: {
        data: [
          { id: 't1', ai_model_id: 'm1', priority: 100, weight: 1, enabled: true },
          { id: 't2', ai_model_id: 'm2', priority: 100, weight: 1, enabled: true },
        ],
        total: 2,
      },
    }
    await wrapper.vm.list.fetchDataCb(response)
    expect(mockPerformAction).toHaveBeenCalledWith(expect.objectContaining({
      id: 'route-1',
      action: 'target-stats',
    }))
    expect(response.data.data).toHaveLength(2)
    expect(response.data.data[0].requests).toBe(3)
    expect(response.data.data[0].share).toBe(75)
    expect(response.data.data[0].configured_share).toBe(50)
    expect(response.data.data[0].model_key).toBe('model-a')
    expect(response.data.data[0].traffic_color).toBeTruthy()
    expect(wrapper.vm.windowText).toBeUndefined()
    expect(wrapper.vm.historyRows).toHaveLength(1)
    expect(wrapper.vm.historyRows[0].target_id).toBe('old-target')
    expect(wrapper.vm.hasTraffic).toBe(true)
    expect(wrapper.vm.trafficStats.total_requests).toBe(4)
    expect(wrapper.vm.trafficStats.total_tokens).toBe(20)
    expect(wrapper.vm.trafficStats.total_uncached_input_tokens).toBe(10)
    expect(wrapper.vm.trafficStats.total_cached_read_tokens).toBe(5)
    expect(wrapper.vm.trafficStats.total_cache_write_tokens).toBe(2)
    expect(wrapper.vm.trafficStats.total_output_tokens).toBe(3)
    expect(wrapper.vm.successRateText(response.data.data[0])).toBe('100%')
    const columnFields = wrapper.vm.columns.map(column => column.field)
    expect(columnFields).toContain('success_rate')
    expect(columnFields).toContain('fallback_count')
    expect(columnFields).not.toContain('successes')
    expect(columnFields).not.toContain('attempt_successes')
    expect(columnFields).not.toContain('skipped_count')

    expect(wrapper.vm.columns.some(column => column.field === 'actions')).toBe(false)
    expect(wrapper.vm.columns.some(column => column.field === 'client_model_id')).toBe(false)
    expect(wrapper.vm.columns.some(column => column.field === 'cost_micro')).toBe(false)
    expect(wrapper.vm.columns.some(column => column.field === 'actions')).toBe(false)
    const actionColumn = wrapper.vm.columns[wrapper.vm.columns.length - 1]
    expect(actionColumn.field).toBe('_action')
    expect(actionColumn.fixed).toBe('right')
    expect(actionColumn.width).toBe(120)
    expect(actionColumn.resizable).toBe(false)
    expect(actionColumn.className).toContain('routing-action-column')
    expect(wrapper.vm.historyColumns.some(column => column.dataIndex === 'cost_micro')).toBe(false)
    expect(wrapper.vm.singleActions).toHaveLength(1)
    expect(wrapper.vm.singleActions[0].label).toBe('aice.aiproxy.routing_traffic.view_requests')
    expect(wrapper.vm.singleActions.some(item => item.label === 'common.more')).toBe(false)
    expect(wrapper.vm.singleActions[0].action).toBeInstanceOf(Function)
    expect(wrapper.vm.singleActions[0].meta(response.data.data[0])).toEqual({ validate: true })
    expect(wrapper.vm.singleActions[0].meta({ target_id: '' })).toEqual({ validate: false })

    wrapper.vm.singleActions[0].action(response.data.data[0])
    expect(wrapper.emitted()['view-requests'][0]).toEqual([{
      targetId: 't1',
      mode: 'final',
      targetLabel: 'model-a · Provider A (provider-a)',
    }])
    wrapper.vm.singleActions[0].action({ target_id: 't2', requests: 0, attempts: 1 })
    expect(wrapper.emitted()['view-requests'][1]).toEqual([{ targetId: 't2', mode: 'attempt', targetLabel: 't2' }])
    expect(wrapper.vm.historyRows[0].target_id).toBe('old-target')

    const columnsByField = field => wrapper.vm.columns.find(column => column.field === field)
    expect(columnsByField('priority')).toBeUndefined()
    expect(columnsByField('weight')).toBeUndefined()
    expect(columnsByField('configured_share')).toBeUndefined()
    const headerCases = [
      ['routing_config', 'col_routing_config', 'col_routing_config_tip'],
      ['enabled', 'col_enabled', 'col_enabled_tip'],
      ['health_status', 'col_health_status', 'col_health_status_tip'],
      ['share', 'col_actual_share', 'col_actual_share_tip'],
      ['requests', 'col_requests', 'col_requests_tip'],
      ['success_rate', 'col_success_rate', 'col_success_rate_tip'],
      ['attempts', 'col_attempts', 'col_attempts_tip'],
      ['fallback_count', 'col_fallback_count', 'col_fallback_count_tip'],
      ['latency_avg_ms', 'col_latency', 'col_latency_tip'],
      ['uncached_input_tokens', 'col_tokens', 'col_tokens_tip'],
      ['last_error_class', 'col_last_error', 'col_last_error_tip'],
    ]
    headerCases.forEach(([field, titleKey, tipKey]) => {
      const column = columnsByField(field)
      expect(column.title).toBe(`aice.aiproxy.routing_traffic.${titleKey}`)
      expect(typeof column.slots.header).toBe('function')
      const header = renderVNode(column.slots.header({ column: { title: column.title } })[0])
      expect(header.text()).toContain(`aice.aiproxy.routing_traffic.${titleKey}`)
      expect(header.html()).toContain(`aice.aiproxy.routing_traffic.${tipKey}`)
      const tooltip = header.find('a-tooltip-stub')
      expect(tooltip.exists()).toBe(true)
      expect(tooltip.find('.table-column-header').exists()).toBe(true)
      expect(tooltip.find('.table-column-header-icon').exists()).toBe(true)
      expect(tooltip.text()).toContain(`aice.aiproxy.routing_traffic.${titleKey}`)
      header.destroy()
    })

    const firstRow = response.data.data[0]
    const routingConfigCell = renderVNode(columnsByField('routing_config').slots.default({ row: firstRow })[0])
    expect(routingConfigCell.find('.routing-priority-tag').text()).toContain('col_priority')
    expect(routingConfigCell.find('.routing-priority-tag').text()).toContain('100')
    expect(routingConfigCell.find('.routing-weight-text').text()).toContain('col_weight')
    expect(routingConfigCell.find('.routing-weight-text').text()).toContain('1')
    expect(routingConfigCell.find('.routing-config-share-text').text()).toContain('col_configured_share')
    expect(routingConfigCell.find('.routing-config-share-text').text()).toContain('50%')
    expect(routingConfigCell.find('.routing-config-share-track').exists()).toBe(false)
    expect(routingConfigCell.find('.routing-config-share-fill').exists()).toBe(false)
    routingConfigCell.destroy()

    ;[
      ['requests', '3', ['aice.aiproxy.observability.successes', 'aice.aiproxy.observability.failures']],
      ['success_rate', '100%', ['aice.aiproxy.observability.successes', 'aice.aiproxy.observability.failures']],
      ['attempts', '3', ['aice.aiproxy.routing_traffic.attempt_successes', 'aice.aiproxy.routing_traffic.attempt_failures', 'aice.aiproxy.routing_traffic.skipped_count']],
      ['fallback_count', '1', ['aice.aiproxy.routing_traffic.fallback_count', 'aice.aiproxy.routing_traffic.skipped_count']],
      ['uncached_input_tokens', '20', ['aice.aiproxy.routing_traffic.token_uncached_input', 'aice.aiproxy.routing_traffic.token_cached_read', 'aice.aiproxy.routing_traffic.token_cache_write', 'aice.aiproxy.routing_traffic.token_output', 'aice.aiproxy.routing_traffic.token_reasoning']],
    ].forEach(([field, expectedText, tooltipKeys]) => {
      const column = columnsByField(field)
      expect(column.showOverflow).toBe(false)
      const cell = renderVNode(column.slots.default({ row: firstRow })[0])
      expect(cell.find('.routing-cell-tip').text()).toBe(expectedText)
      const tooltip = cell.find('a-tooltip-stub')
      expect(tooltip.exists()).toBe(true)
      tooltipKeys.forEach(key => {
        expect(tooltip.attributes('title')).toContain(key)
      })
      cell.destroy()
    })

    const healthAvailableCell = renderVNode(columnsByField('health_status').slots.default({ row: firstRow })[0])
    expect(healthAvailableCell.find('.routing-health-main').exists()).toBe(true)
    expect(healthAvailableCell.text()).toContain('aice.aiproxy.effective_status.available')
    expect(healthAvailableCell.find('.routing-health-detail').exists()).toBe(false)
    healthAvailableCell.destroy()
    const unavailableRow = response.data.data[1]
    const healthUnavailableCell = renderVNode(columnsByField('health_status').slots.default({ row: unavailableRow })[0])
    expect(healthUnavailableCell.text()).toContain('aice.aiproxy.effective_status.unavailable')
    expect(healthUnavailableCell.find('.routing-health-reason').text()).toBe('credential_invalid')
    expect(healthUnavailableCell.find('.routing-health-detail').text()).toBe('HTTP 401: invalid api key')
    const healthTooltip = healthUnavailableCell.find('a-tooltip-stub')
    expect(healthTooltip.exists()).toBe(true)
    expect(healthTooltip.attributes('title')).toContain('credential_invalid')
    expect(healthTooltip.attributes('title')).toContain('HTTP 401: invalid api key')
    healthUnavailableCell.destroy()
    expect(wrapper.vm.parseHealthReason('credential_invalid: HTTP 401: invalid api key')).toEqual({ reasonCode: 'credential_invalid', detail: 'HTTP 401: invalid api key' })
    expect(wrapper.vm.parseHealthReason('target_disabled')).toEqual({ reasonCode: 'target_disabled', detail: '' })
    expect(wrapper.vm.parseHealthReason('raw upstream failure')).toEqual({ reasonCode: '', detail: 'raw upstream failure' })

    expect(wrapper.vm.requestTooltip(firstRow)).toContain('\n')
    expect(wrapper.vm.requestTooltip(firstRow)).toContain('observability.successes')
    expect(wrapper.vm.requestTooltip(firstRow)).toContain('observability.failures')
    expect(wrapper.vm.attemptTooltip(firstRow)).toContain('attempt_successes')
    expect(wrapper.vm.attemptTooltip(firstRow)).toContain('attempt_failures')
    expect(wrapper.vm.attemptTooltip(firstRow)).toContain('skipped_count')
    expect(wrapper.vm.attemptTooltip({ ...firstRow, skipped_count: 0 })).not.toContain('skipped_count')
    expect(wrapper.vm.tokenTooltip(firstRow)).toContain('token_uncached_input')
    expect(wrapper.vm.tokenTooltip(firstRow)).toContain('token_reasoning')
    expect(wrapper.vm.tokenTooltip({ ...firstRow, reasoning_tokens: 0 })).not.toContain('token_reasoning')
    expect(wrapper.vm.fallbackTooltip(firstRow).split('\n')[0]).toBe('aice.aiproxy.routing_traffic.fallback_count: 1')
    expect(wrapper.vm.fallbackTooltip(firstRow)).not.toContain('aice.aiproxy.routing_traffic.col_fallback_count_tip')
    expect(wrapper.vm.fallbackTooltip({ ...firstRow, health_skipped_count: 2 })).toContain('aice.aiproxy.observability.health_skipped')
    expect(wrapper.vm.fallbackTooltip({ ...firstRow, skipped_count: 0 })).not.toContain('aice.aiproxy.routing_traffic.skipped_count')

    const historyAttempts = wrapper.vm.historyColumns.find(column => column.dataIndex === 'attempts')
    expect(typeof historyAttempts.title).toBe('function')
    const historyHeader = renderVNode(historyAttempts.title())
    expect(historyHeader.text()).toContain('aice.aiproxy.routing_traffic.col_attempts')
    expect(historyHeader.html()).toContain('aice.aiproxy.routing_traffic.col_attempts_tip')
    historyHeader.destroy()
    const historyCell = renderVNode(historyAttempts.customRender(0, { ...firstRow, attempts: 2 }))
    expect(historyCell.find('.routing-cell-tip').text()).toBe('2')
    expect(historyCell.find('a-tooltip-stub').exists()).toBe(true)
    historyCell.destroy()

    wrapper.destroy()
  })

  it('does not show traffic share when there is no traffic', async () => {
    mockPerformAction.mockResolvedValue({
      data: {
        ai_routing: {
          route_id: 'route-1',
          total_requests: 0,
          total_successes: 0,
          targets: [{ target_id: 't1', requests: 0, successes: 0, share: 0 }],
        },
      },
    })
    const { wrapper } = mountList()
    await wrapper.vm.fetchTrafficStats()
    expect(wrapper.vm.trafficStats.total_requests).toBe(0)
    expect(wrapper.vm.hasTraffic).toBe(false)
    expect(wrapper.vm.barTargets).toEqual([])
    wrapper.destroy()
  })
})
