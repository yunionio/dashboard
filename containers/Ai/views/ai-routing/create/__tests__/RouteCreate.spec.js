import { shallowMount } from '@vue/test-utils'
import AiRoutingCreate from '../index.vue'

const mockCreate = jest.fn()
const mockPush = jest.fn()
const mockWarning = jest.fn()

jest.mock('@/utils/validate', () => ({
  validateModelForm: jest.fn().mockResolvedValue(true),
}), { virtual: true })
jest.mock('@/utils/manager', () => ({
  Manager: jest.fn().mockImplementation(() => ({
    create: (...args) => mockCreate(...args),
    list: jest.fn().mockResolvedValue({ data: { data: [] } }),
  })),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyRoutingStrategy', () => ({
  buildStrategyFormPayload: () => ({ strategy: { version: 1, type: 'priority' } }),
  defaultStrategyForm: () => ({ type: 'priority', max_attempts: 3, request_timeout_seconds: 0 }),
  ROUTE_STRATEGY_MAX_TARGETS: 32,
  strategyTargetError: () => null,
  validateRoutingTargets: () => null,
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyRouteCreate', () => ({
  buildRouteCreatePayload: jest.fn((form, targets) => ({
    payload: { generate_name: form.generate_name, model_key: form.model_key, models: targets, strategy: { type: 'priority' } },
  })),
  fetchRouteModels: jest.fn().mockResolvedValue([
    { id: 'm1', model_key: 'gpt-4o', providerId: 'p1', providerName: 'OpenAI', available: true, category: 'llm', context_window: 128000, input_modalities: ['text'] },
    { id: 'm2', model_key: 'deepseek-chat', providerId: 'p2', providerName: 'DeepSeek', available: true, category: 'llm', context_window: 1000000, input_modalities: ['text'] },
  ]),
  mergeRouteTargets: (existing, ids) => ids.map((id, index) => existing.find(item => item.ai_model_id === id) || ({
    _key: `target-${id}-${index}`,
    ai_model_id: id,
    priority: 100,
    weight: 1,
  })),
  parsePresetModelIds: raw => String(raw || '').split(',').map(v => v.trim()).filter(Boolean),
  validateRouteTargetsForm: () => '',
}), { virtual: true })
jest.mock('../../components/RouteTargetsPanel.vue', () => ({ name: 'RouteTargetsPanel', props: ['models', 'value', 'maxTargets', 'showHeader'], template: '<div class="route-targets-panel-stub" />' }))
jest.mock('../../components/RouteStrategyFields.vue', () => ({ name: 'RouteStrategyFields', props: ['value', 'models', 'targetModelIds'], template: '<div class="route-strategy-fields-stub" />' }))

function mountPage (query = {}) {
  return shallowMount(AiRoutingCreate, {
    mocks: {
      $t: key => key,
      $te: () => true,
      $validate: () => (rule, value, callback) => callback(),
      $message: { warning: mockWarning, error: jest.fn(), success: jest.fn() },
      $router: { push: mockPush },
      $route: { query },
    },
    stubs: {
      'page-header': true,
      'page-body': { template: '<div><slot /></div>' },
      'page-footer': { template: '<div><slot name="left" /><slot name="right" /></div>' },
      'a-form-model': { template: '<form><slot /></form>' },
      'a-form-model-item': { template: '<div><slot /></div>' },
      'a-divider': true,
      'a-input': true,
      'a-card': { template: '<div><slot /></div>' },
      'a-alert': true,
      'a-button': { template: '<button><slot /></button>' },
      'a-spin': { template: '<div><slot /></div>' },
    },
  })
}

describe('RouteCreate single page', () => {
  beforeEach(() => {
    mockCreate.mockReset()
    mockPush.mockReset()
    mockWarning.mockReset()
  })

  it('prefills preset models on one page and returns to route list after route creation', async () => {
    const wrapper = mountPage({ model_ids: 'm1,m2' })
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(wrapper.find('a-steps-stub').exists()).toBe(false)
    expect(wrapper.find('route-targets-panel-stub').exists()).toBe(true)
    const html = wrapper.html()
    expect(wrapper.find('.route-create-page').exists()).toBe(true)
    expect(html.indexOf('route-strategy-fields-stub')).toBeGreaterThan(-1)
    expect(html.indexOf('route-strategy-fields-stub')).toBeLessThan(html.indexOf('route-targets-panel-stub'))
    expect(wrapper.vm.routeModels).toHaveLength(2)
    expect(wrapper.vm.selectedModelIds).toEqual(['m1', 'm2'])
    expect(wrapper.vm.targets.map(item => item.ai_model_id)).toEqual(['m1', 'm2'])

    await wrapper.setData({
      form: { generate_name: 'route-a', model_key: 'route-a' },
    })
    mockCreate.mockResolvedValue({ data: { id: 'route-1', name: 'route-a' } })
    await wrapper.vm.handleSubmit()
    expect(mockCreate).toHaveBeenCalled()
    expect(mockPush).toHaveBeenCalledWith({ name: 'AiRoutingList' })
    wrapper.destroy()
  })

  it('rejects submit when no target model is selected', async () => {
    const wrapper = mountPage()
    await new Promise(resolve => setTimeout(resolve, 0))
    await wrapper.setData({
      form: { generate_name: 'route-a', model_key: 'route-a' },
    })
    await wrapper.vm.handleSubmit()
    expect(mockWarning).toHaveBeenCalledWith('aice.aiproxy.wizard.select_models_required')
    expect(mockCreate).not.toHaveBeenCalled()
    wrapper.destroy()
  })
})
