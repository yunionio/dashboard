import { shallowMount } from '@vue/test-utils'
import Detail from '../Detail.vue'

jest.mock('@/utils/common/tableColumn', () => ({
  getEnabledTableColumn: () => ({ field: 'enabled', title: 'enabled' }),
}), { virtual: true })
jest.mock('@Ai/views/llm-deployment/utils/columns', () => ({
  getDeploymentCategoriesTableColumn: () => ({ field: 'categories', title: 'categories' }),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  effectiveStatusMeta: status => (status ? { color: 'green', labelKey: `status.${status}` } : null),
  strategyTypeOf: row => String(row?.strategy?.type || 'priority'),
}), { virtual: true })
jest.mock('@Ai/utils/aiModelNames', () => ({
  fetchAiModelBriefMap: jest.fn().mockResolvedValue({
    m2: { model_key: 'moonshot-v1-128k', name: 'Moonshot', providerName: 'moonshot', providerKey: 'moonshot' },
  }),
  formatAiModelBriefLabel: meta => (meta ? meta.model_key : '-'),
}), { virtual: true })

const STUBS = {
  'a-tag': { template: '<span><slot /></span>' },
  'side-page-trigger': { template: '<span><slot /></span>' },
  detail: { props: ['data', 'baseInfo', 'extraInfo'], template: '<div />' },
}

function mountDetail (data) {
  return shallowMount(Detail, {
    propsData: {
      data,
      onManager: jest.fn(),
    },
    mocks: {
      $t: key => key,
      $te: () => true,
      $moment: () => ({ format: () => '2026-12-23 00:00:00' }),
    },
    stubs: STUBS,
  })
}

describe('AiRoutingDetail', () => {
  const data = {
    id: 'route-1',
    name: 'test-refactor',
    enabled: true,
    effective_status: 'available',
    effective_reasons: [],
    model_key: 'refact',
    categories: ['llm'],
    strategy: { type: 'priority', max_attempts: 3, request_timeout_seconds: 0 },
    strategy_consecutive_failures: 0,
    routing_models: [
      { id: 't1', ai_model_id: 'm1', priority: 100, weight: 1, enabled: true },
      { id: 't2', ai_model_id: 'm2', priority: 100, weight: 1, enabled: true },
    ],
  }

  it('builds base info with enabled/total target count', () => {
    const wrapper = mountDetail(data)
    const targetItem = wrapper.vm.baseInfo.find(item => item.field === 'routing_models')
    expect(targetItem.formatter({ row: data })).toBe('2 / 2')
    const disabled = wrapper.vm.baseInfo.find(item => item.field === 'routing_models')
    expect(disabled.formatter({
      row: { ...data, routing_models: [{ id: 't1', enabled: false }, { id: 't2', enabled: true }] },
    })).toBe('1 / 2')
    wrapper.destroy()
  })

  it('provides strategy and health sections for extra info', async () => {
    const wrapper = mountDetail(data)
    await wrapper.vm.loadMeta()
    expect(wrapper.vm.extraInfo.map(item => item.title)).toEqual([
      'aice.aiproxy.routing_detail.strategy',
      'aice.aiproxy.routing_detail.strategy_health',
    ])
    const strategyItems = wrapper.vm.extraInfo[0].items
    expect(strategyItems.some(item => item.field === 'strategy.type')).toBe(true)
    expect(strategyItems.some(item => item.field === 'strategy.max_attempts')).toBe(true)
    const decisionItem = strategyItems.find(item => item.field === 'strategy.model_id')
    expect(decisionItem.hidden()).toBe(true)
    wrapper.destroy()

    const decision = mountDetail({
      ...data,
      strategy: { type: 'decision', model_id: 'm2', preference: 'cost', timeout_seconds: 5, on_error: 'fail', max_attempts: 4 },
    })
    await decision.vm.loadMeta()
    const decisionItemVisible = decision.vm.extraInfo[0].items.find(item => item.field === 'strategy.model_id')
    expect(decisionItemVisible.hidden()).toBe(false)
    expect(decision.vm.decisionModelLabel).toBe('moonshot-v1-128k')
    decision.destroy()
  })
})
