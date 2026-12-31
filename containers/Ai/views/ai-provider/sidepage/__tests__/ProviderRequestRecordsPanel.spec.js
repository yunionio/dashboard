import { shallowMount } from '@vue/test-utils'
import ProviderRequestRecordsPanel from '../ProviderRequestRecordsPanel.vue'

jest.mock('@/components/DateTime', () => ({ name: 'DateTime', render (h) { return h('div') } }))
jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxyResourceScope: () => 'system',
}), { virtual: true })
jest.mock('@Ai/sections/AiproxyRequestRecordsPanel', () => ({
  name: 'AiproxyRequestRecordsPanel',
  props: ['id', 'params'],
  render (h) { return h('div') },
}), { virtual: true })

describe('ProviderRequestRecordsPanel', () => {
  it('reuses the unified request records panel with fixed provider scope', () => {
    const wrapper = shallowMount(ProviderRequestRecordsPanel, {
      propsData: {
        id: 'AiProviderRequestRecordTableForSidePage',
        data: { id: 'provider-1', name: 'Provider A', provider_key: 'provider-a' },
      },
      mocks: { $t: key => key },
      stubs: {
        'aiproxy-request-records-panel': {
          props: ['id', 'params'],
          render (h) { return h('div', { class: 'request-records-panel-stub' }) },
        },
      },
    })
    expect(wrapper.vm.tableParams).toEqual({ provider_id: 'provider-1' })
    const panel = wrapper.find('.request-records-panel-stub')
    expect(panel.exists()).toBe(true)
    wrapper.destroy()
  })
})