import { shallowMount } from '@vue/test-utils'
import ProviderRequestRecordsPanel from '../ProviderRequestRecordsPanel.vue'

jest.mock('@/components/DateTime', () => ({ name: 'DateTime', render (h) { return h('div') } }))
jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxyResourceScope: () => 'system',
}), { virtual: true })
jest.mock('@Ai/components/AiproxyRequestRecordTable', () => ({
  name: 'AiproxyRequestRecordTable',
  render (h) { return h('div') },
}), { virtual: true })
jest.mock('@Ai/views/aiproxy-usage/components/AiproxyRequestRecordsPanel', () => ({
  name: 'AiproxyRequestRecordsPanel',
  props: ['id', 'params', 'fixedFilterLabels', 'credentialParams'],
  render (h) { return h('div') },
}), { virtual: true })

describe('ProviderRequestRecordsPanel', () => {
  it('reuses the unified request records panel with fixed provider and scoped credentials', () => {
    const wrapper = shallowMount(ProviderRequestRecordsPanel, {
      propsData: {
        id: 'AiProviderRequestRecordTableForSidePage',
        data: { id: 'provider-1', name: 'Provider A', provider_key: 'provider-a' },
      },
      mocks: { $t: key => key },
      stubs: {
        'aiproxy-request-records-panel': {
          props: ['id', 'params', 'fixedFilterLabels', 'credentialParams'],
          render (h) { return h('div', { class: 'request-records-panel-stub' }) },
        },
      },
    })
    expect(wrapper.vm.fixedFilterLabels).toEqual({ provider_id: 'Provider A' })
    expect(wrapper.vm.tableParams).toEqual({ provider_id: 'provider-1' })
    expect(wrapper.vm.credentialParams).toEqual({ ai_provider_id: 'provider-1' })
    const panel = wrapper.find('.request-records-panel-stub')
    expect(panel.exists()).toBe(true)
    wrapper.destroy()
  })
})
