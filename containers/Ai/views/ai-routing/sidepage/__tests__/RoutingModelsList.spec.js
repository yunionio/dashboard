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
  getEnabledTableColumn: () => ({ field: 'enabled', title: 'enabled' }),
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
      'a-table': true,
    },
  })
  return { wrapper, list }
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
            { target_id: 't1', requests: 3, successes: 3, failures: 0, share: 75, attempts: 3, attempt_successes: 3, attempt_failures: 0, skipped_count: 1, fallback_count: 0, enabled: true },
            { target_id: 't2', requests: 1, successes: 1, failures: 0, share: 25, attempts: 1, attempt_successes: 1, attempt_failures: 0, enabled: true },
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
    expect(wrapper.vm.summaryItems.find(item => item.label === 'aice.aiproxy.routing_traffic.total_requests').value).toBe('4')
    expect(wrapper.vm.summaryItems.some(item => item.label === 'aice.aiproxy.routing_traffic.cost')).toBe(false)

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
    wrapper.destroy()
  })
})
