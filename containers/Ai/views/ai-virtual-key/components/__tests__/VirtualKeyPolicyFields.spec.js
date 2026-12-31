import { shallowMount } from '@vue/test-utils'
import VirtualKeyPolicyFields from '../VirtualKeyPolicyFields.vue'

const mockList = jest.fn()
jest.mock('@/utils/manager', () => ({
  Manager: jest.fn().mockImplementation(() => ({
    list: (...args) => mockList(...args),
  })),
}), { virtual: true })
jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxyProjectScopedParams: () => ({ project_ids: ['project-1'] }),
  getAiproxyResourceProjectId: () => 'project-1',
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  effectiveStatusMeta: status => ({
    available: { color: 'green', labelKey: 'aice.aiproxy.effective_status.available' },
    degraded: { color: 'orange', labelKey: 'aice.aiproxy.effective_status.degraded' },
    unavailable: { color: 'red', labelKey: 'aice.aiproxy.effective_status.unavailable' },
  }[status] || null),
  strategyTypeOf: row => String(row?.strategy?.type || 'priority'),
}), { virtual: true })
jest.mock('@Ai/utils/aiModelNames', () => ({
  fetchAiModelBriefMap: jest.fn().mockResolvedValue({
    m1: { id: 'm1', model_key: 'gpt-4o', name: 'GPT-4o', providerName: 'OpenAI', providerKey: 'openai' },
  }),
}), { virtual: true })
jest.mock('@Ai/utils/index', () => ({
  getModelIcon: name => (String(name || '').includes('gpt') ? 'gpt.svg' : ''),
  getModelIconLabel: name => String(name || '').slice(0, 2).toUpperCase(),
}), { virtual: true })

const STUBS = {
  'a-form-model-item': { props: ['label', 'extra'], template: '<div class="form-item">{{ label }}<slot /><slot name="extra" /></div>' },
  'a-switch': true,
  'a-radio-group': { template: '<div class="radio-group"><slot /></div>' },
  'a-radio': { props: ['value'], template: '<label class="radio"><slot /></label>' },
  'a-select': { props: ['value', 'options'], template: '<div class="select-stub"><slot /></div>' },
  'a-select-option': { props: ['value', 'label'], template: '<div class="select-option-stub"><slot /></div>' },
  'a-input-number': true,
  'a-input-group': { template: '<div><slot /></div>' },
  'a-date-picker': true,
}

function mountFields (form) {
  return shallowMount(VirtualKeyPolicyFields, {
    propsData: { form },
    mocks: { $t: key => key },
    stubs: STUBS,
  })
}

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0))

describe('VirtualKeyPolicyFields', () => {
  beforeEach(() => {
    mockList.mockReset().mockResolvedValue({ data: { data: [] } })
  })

  it('shows route authorization as a two-option choice and hides route select for allow-all', async () => {
    const form = {
      allow_all_routes: true,
      route_ids: [],
      expires_at: undefined,
      max_tokens_per_request: undefined,
      requests_per_minute: undefined,
      tokens_per_minute: undefined,
    }
    const wrapper = mountFields(form)
    await flushPromises()
    expect(wrapper.text()).toContain('aice.aiproxy.route_authorization')
    expect(wrapper.text()).toContain('aice.aiproxy.allow_all_routes')
    expect(wrapper.text()).toContain('aice.aiproxy.authorized_routes_only')
    expect(wrapper.text()).toContain('aice.aiproxy.allow_all_routes_hint')
    expect(wrapper.findAll('.select-stub')).toHaveLength(0)

    wrapper.vm.routeAccessMode = 'selected'
    await wrapper.vm.$nextTick()
    expect(form.allow_all_routes).toBe(false)
    expect(wrapper.findAll('.select-stub')).toHaveLength(1)
    expect(wrapper.text()).toContain('aice.aiproxy.authorized_routes_hint')

    wrapper.vm.routeAccessMode = 'all'
    await wrapper.vm.$nextTick()
    expect(form.allow_all_routes).toBe(true)
    expect(wrapper.findAll('.select-stub')).toHaveLength(0)
    wrapper.destroy()
  })

  it('renders rich authorized route options with logo, strategy and target summary', async () => {
    mockList.mockResolvedValue({
      data: {
        data: [{
          id: 'r1',
          name: 'OpenAI Route',
          model_key: 'gpt-4o',
          effective_status: 'available',
          strategy: { type: 'priority' },
          routing_models: [{ ai_model_id: 'm1', priority: 1, weight: 10 }],
        }],
      },
    })
    const form = {
      allow_all_routes: false,
      route_ids: [],
      expires_at: undefined,
      max_tokens_per_request: undefined,
      requests_per_minute: undefined,
      tokens_per_minute: undefined,
    }
    const wrapper = mountFields(form)
    await flushPromises()
    expect(wrapper.vm.routeOptions).toHaveLength(1)
    expect(wrapper.vm.routeOptions[0]).toEqual(expect.objectContaining({
      value: 'r1',
      label: 'OpenAI Route · gpt-4o',
      name: 'OpenAI Route',
      modelKey: 'gpt-4o',
      strategyLabel: 'aice.aiproxy.strategy.type.priority',
      statusLabel: 'aice.aiproxy.effective_status.available',
      targetCount: 1,
      primaryTargetLabel: 'gpt-4o · OpenAI',
    }))
    expect(wrapper.text()).toContain('OpenAI Route')
    expect(wrapper.text()).toContain('gpt-4o')
    expect(wrapper.text()).toContain('aice.aiproxy.strategy.type.priority')
    expect(wrapper.text()).toContain('aice.aiproxy.effective_status.available')
    expect(wrapper.text()).toContain('aice.aiproxy.route_models_provider_model_count')
    expect(wrapper.text()).toContain('gpt-4o · OpenAI')
    expect(wrapper.find('.virtual-key-route-option-logo').exists()).toBe(true)
    wrapper.destroy()
  })

  it('hides quota configuration while keeping other limits', () => {
    const form = {
      allow_all_routes: false,
      route_ids: [],
      quota_enabled: true,
      quota_unit: 'tokens',
      quota_amount: 1000,
      quota_window: 'total',
      max_tokens_per_request: 100,
      requests_per_minute: 5,
      tokens_per_minute: 1000,
    }
    const wrapper = mountFields(form)
    expect(wrapper.text()).not.toContain('aice.aiproxy.quota')
    expect(wrapper.text()).toContain('aice.aiproxy.max_tokens_per_request')
    expect(wrapper.text()).toContain('aice.aiproxy.requests_per_minute')
    expect(wrapper.text()).toContain('aice.aiproxy.tokens_per_minute')
    expect(form.quota_enabled).toBe(true)
    expect(form.quota_amount).toBe(1000)
    expect(form.quota_window).toBe('total')
    wrapper.destroy()
  })
})
