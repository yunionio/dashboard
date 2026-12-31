import { shallowMount } from '@vue/test-utils'
import AiRoutingAccessPanel from '../AiRoutingAccessPanel.vue'

jest.mock('@/utils/manager', () => ({
  Manager: jest.fn().mockImplementation(() => ({
    list: jest.fn().mockResolvedValue({ data: { data: [] } }),
    get: jest.fn().mockResolvedValue({ data: {} }),
  })),
}), { virtual: true })
jest.mock('@/mixins/windows', () => ({
  name: 'WindowsMixinMock',
  data: () => ({}),
  methods: {
    createDialog: jest.fn(),
  },
}), { virtual: true })
jest.mock('@/utils/auth', () => ({
  hasPermission: () => true,
}), { virtual: true })
jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxyResourceScope: () => 'system',
  getAiproxyVirtualKeySelectParams: () => ({}),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyVirtualKeyForm', () => ({
  virtualKeyAuthorizesRouting: () => true,
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyEndpoint', () => ({
  buildOpenAIEndpointUrl: () => 'https://example.com/v1/chat/completions',
  resolveAiproxyAnthropicBaseUrl: () => Promise.resolve(''),
  resolveAiproxyAnthropicMessagesUrl: () => Promise.resolve(''),
  resolveAiproxyOpenAIBaseUrl: () => Promise.resolve('https://example.com/v1'),
  isPlaceholderApiKey: value => /<YOUR_API_KEY>/.test(String(value || '')),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyClientModelId', () => ({
  fetchRoutingClientModelOptions: () => Promise.resolve({ options: [] }),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyVirtualKeyApi', () => ({
  revealVirtualKey: jest.fn().mockResolvedValue({ secret: 'sk-0123456789abcdef', name: 'app-key' }),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  extractAiproxyError: error => (error && error.message) || '',
}), { virtual: true })
jest.mock(
  '@Ai/mixins/aiproxyVirtualKeySelectMixin',
  () => jest.requireActual('../../../../mixins/aiproxyVirtualKeySelectMixin'),
  { virtual: true },
)
jest.mock('@Ai/sections/AiproxyClientAccessDetail', () => ({
  name: 'AiproxyClientAccessDetail',
  props: ['virtualKey', 'virtualKeyRef'],
  render (h) {
    return h('div')
  },
}), { virtual: true })

function mountPanel () {
  return shallowMount(AiRoutingAccessPanel, {
    propsData: {
      data: { id: 'route-1', name: 'route-one', model_key: 'model-one' },
    },
    mocks: {
      $t: key => key,
    },
    stubs: {
      'a-alert': {
        props: ['message'],
        render (h) {
          return h('div', { class: 'alert-stub' }, this.message)
        },
      },
      'base-select': true,
      'a-radio-group': true,
      'a-radio-button': true,
      'a-button': {
        render (h) {
          return h('button', this.$slots.default)
        },
      },
    },
  })
}

describe('AiRoutingAccessPanel', () => {
  it('shows placeholder access detail without manual reveal or playground buttons', () => {
    const wrapper = mountPanel()
    const detail = wrapper.findComponent({ name: 'AiproxyClientAccessDetail' })
    expect(detail.exists()).toBe(true)
    expect(detail.props('virtualKey')).toBe('<YOUR_API_KEY>')
    const text = wrapper.text()
    expect(text).not.toContain('aice.aiproxy.reveal_api_key')
    expect(text).not.toContain('aice.aiproxy.playground.open')
    expect(text).toContain('aice.aiproxy.routing_access_hint')
    wrapper.destroy()
  })

  it('auto fetches and passes the revealed key to access detail', async () => {
    const wrapper = mountPanel()
    await wrapper.vm.onVirtualKeyChange('vk-1')
    await wrapper.vm.$nextTick()
    const detail = wrapper.findComponent({ name: 'AiproxyClientAccessDetail' })
    expect(detail.props('virtualKey')).toBe('sk-0123456789abcdef')
    wrapper.destroy()
  })
})
