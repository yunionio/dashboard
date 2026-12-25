import { shallowMount } from '@vue/test-utils'
import FormDialog from '../FormDialog.vue'

const mockFetchSuggestion = jest.fn()

jest.mock('@/mixins/dialog', () => ({
  props: ['params'],
  methods: { cancelDialog: jest.fn() },
}), { virtual: true })
jest.mock('@/mixins/windows', () => ({
  data: () => ({}),
  methods: {},
}), { virtual: true })
jest.mock('@/utils/validate', () => ({
  validateModelForm: jest.fn(() => Promise.resolve()),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  CONTEXT_WINDOW_PRESETS: [
    { value: 8192, label: '8K (8,192)' },
    { value: 32768, label: '32K (32,768)' },
    { value: 128000, label: '128K (128,000)' },
  ],
  defaultModelEndpoints: () => ['chat'],
  formatContextWindow: value => (value > 0 ? String(value) : '-'),
  isContextWindowPreset: value => [8192, 32768, 128000].includes(Number(value)),
  pricingFromForm: value => value || {},
  pricingToForm: value => value || {},
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyModelSuggestion', () => ({
  fetchModelContextWindowSuggestion: (...args) => mockFetchSuggestion(...args),
}), { virtual: true })
jest.mock('@Ai/sections/ModelCategorySelect', () => ({
  name: 'ModelCategorySelect',
  render: h => h('div'),
}), { virtual: true })
jest.mock('@Ai/constants/aiModelCategory', () => ({
  isChatCategory: () => true,
  isEmbeddingCategory: () => false,
  isRerankCategory: () => false,
  normalizeAiModelCategory: value => String(value || 'llm').toLowerCase(),
}), { virtual: true })

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0))

function suggestionFor (modelKey) {
  if (modelKey === 'moonshot-v1-128k') return { model_key: modelKey, context_window: 128000 }
  if (modelKey === 'old-model') return { model_key: modelKey, context_window: 32768 }
  return { model_key: modelKey, context_window: 8192 }
}

function mountDialog (data = {}) {
  return shallowMount(FormDialog, {
    propsData: {
      params: {
        data: [{
          id: 'model-1',
          ai_provider_id: 'provider-1',
          model_key: 'old-model',
          context_window: 32768,
          ...data,
        }],
        onManager: jest.fn(() => Promise.resolve()),
      },
    },
    mocks: {
      $t: key => key,
      $store: { getters: { scope: 'project' } },
    },
    stubs: {
      'a-form-model': true,
      'a-form-model-item': true,
      'a-input': true,
      'a-select': true,
      'a-input-number': true,
      'a-divider': true,
      'a-checkbox-group': true,
      'a-button': true,
      'base-dialog': true,
      'form-actions': true,
      'model-category-select': true,
    },
  })
}

describe('AiModelFormDialog context window', () => {
  beforeEach(() => {
    mockFetchSuggestion.mockReset()
    mockFetchSuggestion.mockImplementation(async modelKey => suggestionFor(modelKey))
  })

  it('auto-follows catalog recommendation when model key changes and value was untouched', async () => {
    const wrapper = mountDialog({ model_key: 'old-model', context_window: 32768 })
    await flushPromises()
    expect(wrapper.vm.contextWindowChoice).toBe(32768)

    wrapper.vm.form.model_key = 'moonshot-v1-128k'
    await wrapper.vm.loadContextWindowSuggestion('moonshot-v1-128k')
    expect(wrapper.vm.form.context_window).toBe(128000)
    expect(wrapper.vm.contextWindowChoice).toBe(128000)
    expect(wrapper.vm.isCurrentContextWindowSuggestion).toBe(true)
    wrapper.destroy()
  })

  it('keeps manual value and only suggests new recommendation after model key changes', async () => {
    const wrapper = mountDialog({ model_key: 'old-model', context_window: 32768 })
    await flushPromises()

    wrapper.vm.handleContextWindowChoice(8192)
    wrapper.vm.form.model_key = 'moonshot-v1-128k'
    await wrapper.vm.loadContextWindowSuggestion('moonshot-v1-128k')
    expect(wrapper.vm.form.context_window).toBe(8192)
    expect(wrapper.vm.contextWindowSuggestion).toBe(128000)
    expect(wrapper.vm.isCurrentContextWindowSuggestion).toBe(false)

    wrapper.vm.applyContextWindowSuggestion()
    expect(wrapper.vm.form.context_window).toBe(128000)
    wrapper.destroy()
  })

  it('keeps non-preset stored values as custom without overwriting them', async () => {
    const wrapper = mountDialog({ model_key: 'old-model', context_window: 131072 })
    await flushPromises()
    expect(wrapper.vm.contextWindowChoice).toBe('custom')
    expect(wrapper.vm.form.context_window).toBe(131072)
    expect(wrapper.vm.contextWindowSuggestion).toBe(32768)
    expect(wrapper.vm.isCurrentContextWindowSuggestion).toBe(false)

    wrapper.vm.form.model_key = 'moonshot-v1-128k'
    await wrapper.vm.loadContextWindowSuggestion('moonshot-v1-128k')
    expect(wrapper.vm.form.context_window).toBe(131072)
    wrapper.destroy()
  })

  it('preserves existing hidden form fields when building payload', async () => {
    const wrapper = mountDialog({
      model_key: 'old-model',
      context_window: 32768,
      protocols: ['openai'],
      pricing: { currency: 'USD' },
    })
    await flushPromises()
    const payload = wrapper.vm.buildPayload()
    expect(payload.context_window).toBe(32768)
    expect(payload.protocols).toEqual(['openai'])
    expect(payload.pricing).toEqual({ currency: 'USD' })
    wrapper.destroy()
  })
})
