import { shallowMount } from '@vue/test-utils'
import SelectedModelsPanel from '../SelectedModelsPanel.vue'

const STUBS = {
  'a-button': { template: '<button class="clear-btn" @click="$emit(\'click\')"><slot /></button>' },
  'a-tag': {
    props: ['closable'],
    template: '<span class="model-tag"><slot /><i class="remove-btn" @click="$emit(\'close\')" /></span>',
  },
}

function mountPanel (propsData) {
  return shallowMount(SelectedModelsPanel, {
    propsData,
    mocks: { $t: key => key },
    stubs: STUBS,
  })
}

describe('SelectedModelsPanel.vue', () => {
  it('shows selected models as removable tags and clears all', async () => {
    const wrapper = mountPanel({
      models: [
        { model_key: 'gpt-4o' },
        { model_key: 'deepseek-chat' },
      ],
      value: ['gpt-4o', 'stale-model'],
    })
    expect(wrapper.text()).toContain('aice.aiproxy.selected_models_count')
    expect(wrapper.findAll('.model-tag')).toHaveLength(2)
    expect(wrapper.text()).toContain('gpt-4o')
    expect(wrapper.text()).toContain('stale-model')

    wrapper.findAll('.remove-btn').at(0).trigger('click')
    expect(wrapper.emitted().input[0]).toEqual([['stale-model']])

    wrapper.find('.clear-btn').trigger('click')
    expect(wrapper.emitted().input[1]).toEqual([[]])
    wrapper.destroy()
  })

  it('shows empty state when no model is selected', () => {
    const wrapper = mountPanel({
      models: [{ model_key: 'gpt-4o' }],
      value: [],
    })
    expect(wrapper.findAll('.model-tag')).toHaveLength(0)
    expect(wrapper.find('.selected-models-empty').text()).toBe('aice.aiproxy.no_selected_models')
    expect(wrapper.find('.clear-btn').exists()).toBe(false)
    wrapper.destroy()
  })
})
