import { shallowMount } from '@vue/test-utils'
import AiProviderCreate from '../index.vue'

const mockPerformClassAction = jest.fn()
const mockCreate = jest.fn()
const mockList = jest.fn()
const mockPush = jest.fn()
const mockMessage = {
  warning: jest.fn(),
  error: jest.fn(),
  success: jest.fn(),
}

jest.mock('@/utils/validate', () => ({
  validateModelForm: jest.fn().mockResolvedValue(true),
}), { virtual: true })
jest.mock('@/utils/manager', () => ({
  Manager: jest.fn().mockImplementation(() => ({
    performClassAction: (...args) => mockPerformClassAction(...args),
    create: (...args) => mockCreate(...args),
    list: (...args) => mockList(...args),
  })),
}), { virtual: true })
jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxyResourceScope: () => 'system',
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyProviderProxy', () => ({
  validateProviderProxyUrl: () => '',
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  extractAiproxyError: err => (err && err.message) || '',
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyProviderCreate', () => ({
  defaultProviderCredentialName: jest.fn(name => {
    const value = String(name || '').trim()
    return value ? `${value}-key` : ''
  }),
  defaultProviderCreateForm: () => ({
    provider_type: 'builtin',
    generate_name: '',
    name: '',
    provider_key: '',
    api_mode: 'openai',
    base_url: '',
    openai_base_url: '',
    anthropic_base_url: '',
    gemini_base_url: '',
    proxy_url: '',
    moonshot_region: 'cn',
    key_name: '',
    secret: '',
  }),
  hasCustomProtocolBaseURL: jest.fn(form => Boolean(form.openai_base_url || form.anthropic_base_url || form.gemini_base_url || form.base_url)),
  buildProviderConnectionPayload: jest.fn(form => ({
    payload: {
      provider_key: form.provider_key,
      config: form.base_url ? { base_url: form.base_url } : undefined,
    },
  })),
  buildProviderCreatePayload: jest.fn((form, { models = [] } = {}) => {
    if (!String(form.secret || '').trim()) {
      return { error: 'aice.aiproxy.credential_secret_required' }
    }
    if (!models.length) {
      return { error: 'aice.aiproxy.provider_create_models_required' }
    }
    return {
      payload: {
        generate_name: form.generate_name,
        provider_key: form.provider_key,
        config: form.base_url ? { base_url: form.base_url } : undefined,
        key: {
          ...(form.key_name ? { name: form.key_name } : {}),
          secret: form.secret,
        },
        models,
      },
    }
  }),
  normalizeConnectivityModels: jest.fn((models, source) => (models || []).map(item => ({
    model_key: item.model_key,
    category: item.category || 'llm',
    context_window: item.context_window || 0,
    input_modalities: item.input_modalities || ['text'],
    source,
  }))),
  syncProviderModelSelection: jest.fn((values, models) => {
    const allowed = new Set((models || []).map(item => String(item.model_key || '').toLowerCase()))
    return (values || []).filter(item => allowed.has(String(item || '').toLowerCase()))
  }),
}), { virtual: true })
jest.mock('../../components/ProviderConnectionFields', () => ({
  name: 'ProviderConnectionFields',
  template: '<div class="connection-fields-stub" />',
}))
jest.mock('@Ai/utils/aiproxyModelSuggestion', () => ({
  enrichModelContextWindowSuggestions: async models => models,
  fetchModelContextWindowSuggestion: async () => null,
}), { virtual: true })
jest.mock('../../components/ProviderModelPicker', () => ({
  name: 'ProviderModelPicker',
  props: ['models', 'value'],
  template: '<div class="picker-stub" />',
}))

function getWizard (wrapper) {
  return wrapper.findComponent({ name: 'ProviderCreateWizard' }).vm
}

function setWizardData (wrapper, data) {
  return wrapper.findComponent({ name: 'ProviderCreateWizard' }).setData(data)
}

function mountPage () {
  return shallowMount(AiProviderCreate, {
    mocks: {
      $t: key => key,
      $te: () => true,
      $validate: () => (rule, value, callback) => callback(),
      $message: mockMessage,
      $router: { push: mockPush },
      $Manager: jest.fn(() => ({ create: mockCreate })),
    },
    stubs: {
      ProviderCreateWizard: false,
      'page-header': true,
      'page-body': { template: '<div><slot /></div>' },
      'page-footer': {
        template: '<div class="page-footer"><slot name="left" /><slot name="right" /></div>',
      },
      'provider-connection-fields': { template: '<div class="connection-fields-stub" />' },
      'provider-model-picker': {
        props: ['models', 'value'],
        template: '<div class="picker-stub" />',
      },
      'a-form-model': { template: '<form><slot /></form>' },
      'a-form-model-item': { template: '<div><slot /></div>' },
      'a-divider': { template: '<div class="divider"><slot /></div>' },
      'a-alert': { props: ['message'], template: '<div class="alert">{{ message }}</div>' },
      'a-card': { template: '<div><slot /></div>' },
      'a-collapse': { template: '<div><slot /></div>' },
      'a-collapse-panel': { template: '<div><slot /></div>' },
      'a-input': true,
      'a-input-password': true,
      'a-input-number': true,
      'a-select': {
        props: ['disabled', 'options', 'value'],
        template: '<select class="select-stub" :disabled="disabled"></select>',
      },
      'a-button': {
        props: ['disabled', 'loading'],
        template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
      },
      'a-steps': { template: '<div class="steps"><slot /></div>' },
      'a-step': { props: ['title'], template: '<div class="step">{{ title }}</div>' },
      'a-spin': { template: '<div><slot /></div>' },
      'a-descriptions': true,
      'a-descriptions-item': true,
    },
  })
}

function connectivitySuccess (models = [
  { model_key: 'gpt-4o', category: 'llm', context_window: 128000 },
  { model_key: 'gpt-4o-mini', category: 'llm', context_window: 128000 },
]) {
  mockPerformClassAction.mockResolvedValue({
    data: {
      ok: true,
      models_source: 'upstream',
      models,
    },
  })
}

describe('ProviderCreate single page', () => {
  beforeEach(() => {
    mockPerformClassAction.mockReset()
    mockCreate.mockReset()
    mockList.mockReset()
    mockPush.mockReset()
    Object.keys(mockMessage).forEach(key => mockMessage[key].mockReset())
  })

  it('walks through connection test and model selection steps without showing create before test success', async () => {
    const wrapper = mountPage()
    expect(wrapper.findAll('.step')).toHaveLength(2)
    expect(wrapper.find('.connection-fields-stub').exists()).toBe(true)
    expect(wrapper.find('.picker-stub').exists()).toBe(false)
    expect(wrapper.find('.page-footer').text()).toContain('aice.aiproxy.test_connection')
    expect(wrapper.find('.page-footer').text()).not.toContain('aice.aiproxy.wizard.create_provider')
    expect(getWizard(wrapper).currentStep).toBe(0)
    expect(getWizard(wrapper).completed).toBe(false)
    expect(wrapper.text()).toContain('aice.aiproxy.initial_credential')
    expect(wrapper.text()).not.toContain('aice.aiproxy.credential_priority')
    expect(wrapper.text()).not.toContain('aice.aiproxy.credential_weight')
    expect(wrapper.text()).not.toContain('aice.aiproxy.model_restrictions')
    expect(wrapper.text()).not.toContain('aice.aiproxy.advanced_model_restrictions')

    await wrapper.setData({
      form: {
        ...getWizard(wrapper).form,
        generate_name: 'demo-provider',
        provider_key: 'openai',
        secret: 'sk-test',
      },
    })
    connectivitySuccess()
    await getWizard(wrapper).handleTestConnection()
    await wrapper.vm.$nextTick()
    expect(getWizard(wrapper).currentStep).toBe(1)
    expect(wrapper.find('.picker-stub').exists()).toBe(true)
    expect(getWizard(wrapper).availableModels).toHaveLength(2)
    expect(getWizard(wrapper).selectedModelKeys).toEqual([])
    expect(getWizard(wrapper).createDisabled).toBe(true)
    expect(getWizard(wrapper).form.key_name).toBe('demo-provider-key')
    expect(getWizard(wrapper).connectionSummaryItems.find(item => item.label === 'aice.aiproxy.credential_name').value).toBe('demo-provider-key')
    expect(wrapper.find('.page-footer').text()).not.toContain('aice.aiproxy.test_connection')
    expect(wrapper.find('.page-footer').text()).toContain('aice.aiproxy.wizard.create_provider')

    await wrapper.setData({ selectedModelKeys: ['gpt-4o'] })
    expect(getWizard(wrapper).createDisabled).toBe(false)
    wrapper.destroy()
  })

  it('auto-fills credential name from provider name and keeps manual edits', async () => {
    const wrapper = mountPage()
    await wrapper.setData({
      form: {
        ...getWizard(wrapper).form,
        generate_name: 'deepseek-prod',
        provider_key: 'deepseek',
      },
    })
    await wrapper.vm.$nextTick()
    expect(getWizard(wrapper).form.key_name).toBe('deepseek-prod-key')

    await wrapper.setData({
      form: {
        ...getWizard(wrapper).form,
        generate_name: 'deepseek-staging',
      },
    })
    await wrapper.vm.$nextTick()
    expect(getWizard(wrapper).form.key_name).toBe('deepseek-staging-key')

    await wrapper.setData({
      form: {
        ...getWizard(wrapper).form,
        key_name: 'custom-primary',
      },
    })
    await wrapper.setData({
      form: {
        ...getWizard(wrapper).form,
        generate_name: 'deepseek-prod',
      },
    })
    await wrapper.vm.$nextTick()
    expect(getWizard(wrapper).form.key_name).toBe('custom-primary')
    wrapper.destroy()
  })

  it('invalidates connectivity test and returns to connection step when connection fields change', async () => {
    const wrapper = mountPage()
    await wrapper.setData({
      form: {
        ...getWizard(wrapper).form,
        generate_name: 'demo-provider',
        provider_key: 'openai',
        secret: 'sk-test',
      },
    })
    connectivitySuccess()
    await getWizard(wrapper).handleTestConnection()
    await wrapper.setData({ selectedModelKeys: ['gpt-4o'] })
    expect(getWizard(wrapper).currentStep).toBe(1)
    expect(getWizard(wrapper).connectivity.tested).toBe(true)

    await wrapper.setData({
      form: {
        ...getWizard(wrapper).form,
        secret: 'sk-new',
      },
    })
    await wrapper.vm.$nextTick()
    expect(getWizard(wrapper).currentStep).toBe(0)
    expect(getWizard(wrapper).connectivity.tested).toBe(false)
    expect(getWizard(wrapper).connectivity.ok).toBe(false)
    expect(getWizard(wrapper).availableModels).toEqual([])
    expect(getWizard(wrapper).selectedModelKeys).toEqual([])
    expect(wrapper.find('.picker-stub').exists()).toBe(false)
    wrapper.destroy()
  })

  it('keeps valid selections on retest, submits key/models, and verifies created resources', async () => {
    const wrapper = mountPage()
    await wrapper.setData({
      form: {
        ...getWizard(wrapper).form,
        generate_name: 'demo-provider',
        provider_key: 'openai',
        key_name: '',
        secret: 'sk-test',
      },
    })
    connectivitySuccess()
    await getWizard(wrapper).testConnectivity()
    expect(getWizard(wrapper).selectedModelKeys).toEqual([])

    await wrapper.setData({
      selectedModelKeys: ['gpt-4o', 'stale-selected'],
    })
    connectivitySuccess()
    await getWizard(wrapper).testConnectivity()
    expect(getWizard(wrapper).selectedModelKeys).toEqual(['gpt-4o'])
    expect(getWizard(wrapper).completed).toBe(false)

    mockCreate.mockResolvedValue({
      data: {
        id: 'prov-1',
        name: 'demo-provider',
        key_count: 1,
        usable_key_count: 1,
        model_count: 1,
        enabled_model_count: 1,
      },
    })
    mockList.mockResolvedValue({
      data: {
        data: [{ id: 'model-1', model_key: 'gpt-4o' }],
      },
    })
    await getWizard(wrapper).handleSubmit()
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        generate_name: 'demo-provider',
        provider_key: 'openai',
        key: expect.objectContaining({
          secret: 'sk-test',
        }),
        models: [expect.objectContaining({ model_key: 'gpt-4o' })],
      }),
    }))
    expect(mockCreate.mock.calls[0][0].data.key.name).toBe('demo-provider-key')
    expect(mockCreate.mock.calls[0][0].data.key.priority).toBeUndefined()
    expect(mockCreate.mock.calls[0][0].data.key.weight).toBeUndefined()
    expect(mockCreate.mock.calls[0][0].data.key.allowed_model_keys).toBeUndefined()
    expect(mockCreate.mock.calls[0][0].data.key.blocked_model_keys).toBeUndefined()
    expect(getWizard(wrapper).completed).toBe(true)
    expect(getWizard(wrapper).submitError).toBe('')
    expect(getWizard(wrapper).createdProvider.modelIds).toEqual(['model-1'])

    wrapper.vm.goCreateRoute(getWizard(wrapper).createdProvider)
    expect(mockPush).toHaveBeenCalledWith({
      name: 'AiRoutingCreate',
      query: { provider_id: 'prov-1', model_ids: 'model-1' },
    })
    wrapper.destroy()
  })

  it('requires the initial credential secret before submitting', async () => {
    const wrapper = mountPage()
    await wrapper.setData({
      form: {
        ...getWizard(wrapper).form,
        generate_name: 'required-provider',
        provider_key: 'openai',
      },
    })
    await getWizard(wrapper).handleSubmit()
    expect(mockCreate).not.toHaveBeenCalled()
    expect(mockMessage.warning).toHaveBeenCalledWith('aice.aiproxy.credential_secret_required')
    expect(getWizard(wrapper).completed).toBe(false)
    wrapper.destroy()
  })

  it('requires at least one selected model before submitting', async () => {
    const wrapper = mountPage()
    await wrapper.setData({
      form: {
        ...getWizard(wrapper).form,
        generate_name: 'required-provider',
        provider_key: 'openai',
        secret: 'sk-test',
      },
    })
    await getWizard(wrapper).handleSubmit()
    expect(mockCreate).not.toHaveBeenCalled()
    expect(mockMessage.warning).toHaveBeenCalledWith('aice.aiproxy.provider_create_models_required')
    expect(getWizard(wrapper).completed).toBe(false)
    wrapper.destroy()
  })

  it('stays on the form and reports an error when created credential or models are missing', async () => {
    const wrapper = mountPage()
    await wrapper.setData({
      form: {
        ...getWizard(wrapper).form,
        generate_name: 'demo-provider',
        provider_key: 'openai',
        secret: 'sk-test',
      },
    })
    connectivitySuccess([{ model_key: 'gpt-4o', category: 'llm', context_window: 128000 }])
    await getWizard(wrapper).testConnectivity()
    await wrapper.setData({ selectedModelKeys: ['gpt-4o'] })

    mockCreate.mockResolvedValueOnce({
      data: {
        id: 'prov-1',
        name: 'demo-provider',
        key_count: 0,
        usable_key_count: 0,
        model_count: 1,
        enabled_model_count: 1,
      },
    })
    await getWizard(wrapper).handleSubmit()
    expect(getWizard(wrapper).completed).toBe(false)
    expect(getWizard(wrapper).submitError).toBe('aice.aiproxy.provider_create_verify_failed')
    expect(mockMessage.error).toHaveBeenCalledWith('aice.aiproxy.provider_create_verify_failed')
    expect(getWizard(wrapper).form.secret).toBe('sk-test')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.alert').exists()).toBe(true)

    mockCreate.mockResolvedValueOnce({
      data: {
        id: 'prov-2',
        name: 'demo-provider',
        key_count: 1,
        usable_key_count: 1,
        model_count: 0,
        enabled_model_count: 0,
      },
    })
    await getWizard(wrapper).handleSubmit()
    expect(getWizard(wrapper).completed).toBe(false)
    expect(getWizard(wrapper).submitError).toBe('aice.aiproxy.provider_create_verify_failed')
    wrapper.destroy()
  })

  it('fails verification by listing children when create response omits summaries', async () => {
    const wrapper = mountPage()
    await wrapper.setData({
      form: {
        ...getWizard(wrapper).form,
        generate_name: 'demo-provider',
        provider_key: 'openai',
        secret: 'sk-test',
      },
    })
    connectivitySuccess([{ model_key: 'gpt-4o', category: 'llm', context_window: 128000 }])
    await getWizard(wrapper).testConnectivity()
    await wrapper.setData({ selectedModelKeys: ['gpt-4o'] })

    mockCreate.mockResolvedValue({ data: { id: 'prov-1', name: 'demo-provider' } })
    mockList.mockImplementation(() => {
      // First list checks ai_keys; the second checks ai_models.
      if (mockList.mock.calls.length <= 1) {
        return Promise.resolve({ data: { data: [] } })
      }
      return Promise.resolve({ data: { data: [{ id: 'model-1', model_key: 'gpt-4o' }] } })
    })
    await getWizard(wrapper).handleSubmit()
    expect(getWizard(wrapper).completed).toBe(false)
    expect(getWizard(wrapper).submitError).toBe('aice.aiproxy.provider_create_verify_failed')
    wrapper.destroy()
  })

  it('clears discovered models when connectivity test fails', async () => {
    const wrapper = mountPage()
    await wrapper.setData({
      form: {
        ...getWizard(wrapper).form,
        generate_name: 'demo-provider',
        provider_key: 'openai',
        secret: 'sk-test',
      },
      availableModels: [
        { model_key: 'gpt-4o', category: 'llm', context_window: 128000, input_modalities: ['text'], source: 'upstream' },
        { model_key: 'gpt-4o-mini', category: 'llm', context_window: 128000, input_modalities: ['text'], source: 'upstream' },
      ],
      selectedModelKeys: ['gpt-4o'],
    })
    mockPerformClassAction.mockRejectedValue(new Error('bad secret'))
    await getWizard(wrapper).testConnectivity()
    expect(getWizard(wrapper).availableModels).toEqual([])
    expect(getWizard(wrapper).selectedModelKeys).toEqual([])
    expect(getWizard(wrapper).connectivity.error).toBe('bad secret')
    expect(getWizard(wrapper).connectivity.ok).toBe(false)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.picker-stub').exists()).toBe(false)
    expect(wrapper.find('.select-stub').exists()).toBe(false)
    wrapper.destroy()
  })
})
