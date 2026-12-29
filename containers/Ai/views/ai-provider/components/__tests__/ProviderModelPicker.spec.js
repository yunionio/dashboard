import { shallowMount } from '@vue/test-utils'
import ProviderModelPicker from '../ProviderModelPicker.vue'

jest.mock('@Ai/constants/aiModelCategory', () => ({
  aiModelCategoryI18nKey: value => `category.${value}`,
  normalizeAiModelCategory: value => String(value || '').trim().toLowerCase(),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  formatContextWindow: value => (value ? String(value) : '-'),
  modelModalitiesLabel: modalities => (Array.isArray(modalities) ? modalities.join(',') : '-'),
  modelSourceLabel: source => `source.${source || 'manual'}`,
}), { virtual: true })

describe('ProviderModelPicker.vue', () => {
  it('starts with no default selection and emits only available keys', () => {
    const wrapper = shallowMount(ProviderModelPicker, {
      propsData: {
        models: [
          { model_key: 'gpt-4o', category: 'llm', context_window: 128000, input_modalities: ['text', 'image'] },
          { model_key: 'deepseek-chat', category: 'llm', context_window: 1000000, input_modalities: ['text'] },
        ],
        value: [],
      },
      mocks: { $t: key => key },
      stubs: {
        'a-input': true,
        'a-table': true,
        'a-empty': true,
      },
    })
    expect(wrapper.vm.value).toEqual([])
    expect(wrapper.vm.selectedRowKeys).toEqual([])
    wrapper.vm.rowSelection.onChange(['gpt-4o', 'not-exist'])
    expect(wrapper.emitted().input[0]).toEqual([['gpt-4o']])
    wrapper.setData({ search: 'deepseek' })
    expect(wrapper.vm.filteredRows.map(row => row.model_key)).toEqual(['deepseek-chat'])
    wrapper.vm.rowSelection.onChange(['gpt-4o', 'deepseek-chat', 'gpt-4o'])
    expect(wrapper.emitted().input[1]).toEqual([['gpt-4o', 'deepseek-chat']])
    wrapper.destroy()
  })

  it('supports removing selected models and clearing selection', async () => {
    const wrapper = shallowMount(ProviderModelPicker, {
      propsData: {
        models: [
          { model_key: 'gpt-4o', category: 'llm', context_window: 128000 },
          { model_key: 'deepseek-chat', category: 'llm', context_window: 1000000 },
        ],
        value: ['gpt-4o', 'deepseek-chat'],
      },
      mocks: { $t: key => key },
      stubs: {
        'a-input': true,
        'a-table': true,
        'a-empty': true,
      },
    })
    wrapper.vm.handleSelectionChange(['gpt-4o'])
    expect(wrapper.emitted().input[0]).toEqual([['gpt-4o']])
    wrapper.vm.handleSelectionChange([])
    expect(wrapper.emitted().input[1]).toEqual([[]])
    wrapper.destroy()
  })
})
