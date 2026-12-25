import { shallowMount } from '@vue/test-utils'
import SetModelsDialog from '../SetModelsDialog.vue'

const mockFetchSuggestion = jest.fn()

jest.mock('@/mixins/dialog', () => ({
  props: ['params'],
  methods: { cancelDialog: jest.fn() },
}), { virtual: true })
jest.mock('@/mixins/windows', () => ({
  data: () => ({}),
  methods: {},
}), { virtual: true })
jest.mock('@Ai/components/AiproxyProviderLabel', () => ({
  name: 'AiproxyProviderLabel',
  render: h => h('div'),
}), { virtual: true })
jest.mock('@/sections/TestButton', () => ({
  name: 'TestButton',
  render: h => h('div'),
}), { virtual: true })
jest.mock('@Ai/utils/aiModelNames', () => ({
  fetchProviderModelKeyOptions: jest.fn(() => Promise.resolve([])),
}), { virtual: true })
jest.mock('@Ai/constants/aiModelCategory', () => ({
  aiModelCategoryOptions: () => [{ value: 'llm', label: 'LLM' }],
  isChatCategory: () => true,
  normalizeAiModelCategory: value => String(value || 'llm').toLowerCase(),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  CONTEXT_WINDOW_PRESETS: [
    { value: 8192, label: '8K (8,192)' },
    { value: 32768, label: '32K (32,768)' },
    { value: 128000, label: '128K (128,000)' },
  ],
  formatContextWindow: value => (value > 0 ? String(value) : '-'),
  isContextWindowPreset: value => [8192, 32768, 128000].includes(Number(value)),
  unwrapAiproxyActionData: res => (res && res.data) || {},
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyModelSuggestion', () => ({
  fetchModelContextWindowSuggestion: (...args) => mockFetchSuggestion(...args),
}), { virtual: true })
jest.mock('@Ai/mixins/providerConnectivityModels', () => jest.requireActual('../../../../mixins/providerConnectivityModels'), { virtual: true })

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0))

function suggestionFor (modelKey) {
  if (modelKey === 'moonshot-v1-128k') return { model_key: modelKey, context_window: 128000 }
  return { model_key: modelKey, context_window: 32768 }
}

function mountDialog () {
  return shallowMount(SetModelsDialog, {
    propsData: {
      params: {
        data: [{
          id: 'provider-1',
          name: 'Moonshot',
          provider_key: 'moonshot',
          config: {},
        }],
        refresh: jest.fn(),
      },
    },
    mocks: {
      $t: key => key,
      $store: { getters: { scope: 'project' } },
      $message: { warning: jest.fn() },
      $notification: { success: jest.fn() },
    },
    stubs: {
      'a-form-model': true,
      'a-form-model-item': true,
      'a-input': true,
      'a-alert': true,
      'a-table': true,
      'a-select': true,
      'a-input-number': true,
      'a-button': true,
      'base-dialog': true,
      'form-actions': true,
      'aiproxy-provider-label': true,
      'test-button': true,
    },
  })
}

describe('AiProviderSetModelsDialog context window', () => {
  beforeEach(() => {
    mockFetchSuggestion.mockReset()
    mockFetchSuggestion.mockImplementation(async modelKey => suggestionFor(modelKey))
  })

  it('uses connectivity context windows and fills remaining rows from catalog suggestions', async () => {
    const wrapper = mountDialog()
    await flushPromises()
    wrapper.vm.applyConnectivityTestResult({
      models_source: 'catalog',
      models: [
        { model_key: 'gpt-4o', context_window: 128000 },
        { model_key: 'unknown-model' },
      ],
    })
    await flushPromises()
    expect(wrapper.vm.modelMeta['gpt-4o'].context_window).toBe(128000)
    expect(wrapper.vm.modelMeta['gpt-4o'].context_window_auto).toBe(true)
    expect(wrapper.vm.modelMeta['unknown-model'].context_window).toBe(32768)
    expect(wrapper.vm.modelMeta['unknown-model'].context_window_auto).toBe(true)
    wrapper.destroy()
  })

  it('supports preset selection, custom input, and manual model suggestions', async () => {
    const wrapper = mountDialog()
    await flushPromises()
    wrapper.vm.applyConnectivityTestResult({
      models_source: 'catalog',
      models: [{ model_key: 'gpt-4o', context_window: 128000 }],
    })
    await flushPromises()

    const row = { model_key: 'gpt-4o' }
    wrapper.vm.handleContextWindowChoice(row, 8192)
    expect(wrapper.vm.contextWindowChoice(row)).toBe(8192)
    expect(wrapper.vm.modelMeta['gpt-4o'].context_window_auto).toBe(false)

    wrapper.vm.handleContextWindowCustom(row, 131072)
    expect(wrapper.vm.contextWindowChoice(row)).toBe('custom')
    expect(wrapper.vm.modelMeta['gpt-4o'].context_window).toBe(131072)

    wrapper.vm.addManualModelKey('moonshot-v1-128k')
    await flushPromises()
    expect(wrapper.vm.modelMeta['moonshot-v1-128k'].context_window).toBe(128000)
    expect(wrapper.vm.selectedModelKeys).toContain('moonshot-v1-128k')

    wrapper.vm.selectedModelKeys = ['gpt-4o', 'moonshot-v1-128k']
    const payload = wrapper.vm.buildSetModelsPayload()
    expect(payload.models.find(item => item.model_key === 'gpt-4o').context_window).toBe(131072)
    expect(payload.models.find(item => item.model_key === 'moonshot-v1-128k').context_window).toBe(128000)
    wrapper.destroy()
  })
})
