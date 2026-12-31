import { shallowMount } from '@vue/test-utils'
import Chat from '../index.vue'

jest.mock('@/mixins/windows', () => ({
  data: () => ({}),
  methods: {},
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyEndpoint', () => ({
  buildAnthropicChatTestRequestConfig: jest.fn(() => ({ url: 'https://gw/v1/messages', headers: {}, body: {} })),
  buildChatTestRequestConfig: jest.fn(() => ({ url: 'https://gw/v1/chat/completions', headers: {}, body: {} })),
  isPlaceholderApiKey: jest.fn(value => /<YOUR_API_KEY>|<virtual-key>/.test(String(value || ''))),
  resolveAiproxyAnthropicMessagesUrl: jest.fn().mockResolvedValue('https://gw/v1/messages'),
  resolveAiproxyChatCompletionsUrl: jest.fn().mockResolvedValue('https://gw/v1/chat/completions'),
  rewriteAiproxyUrlForBrowser: jest.fn(url => url),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyVirtualKeyApi', () => ({
  revealVirtualKey: jest.fn().mockResolvedValue({ secret: 'sk-test', name: 'test-key' }),
}), { virtual: true })
jest.mock('@Ai/mixins/aiproxyVirtualKeySelectMixin', () => {
  const { revealVirtualKey } = require('@Ai/utils/aiproxyVirtualKeyApi')
  const { isPlaceholderApiKey } = require('@Ai/utils/aiproxyEndpoint')
  const { extractAiproxyError } = require('@Ai/utils/aiproxyFormat')
  const { hasPermission } = require('@/utils/auth')
  return {
    __esModule: true,
    default: {
      data () {
        return {
          selectedVirtualKeyId: '',
          selectedVirtualKey: '',
          virtualKeyExtraOpts: [],
          virtualKeyLoading: false,
          virtualKeyRevealError: '',
          virtualKeyFetchPromise: null,
          virtualKeyRequestSeq: 0,
        }
      },
      methods: {
        resolveVirtualKeyId (id) {
          if (!id) return ''
          if (typeof id === 'object') return String(id.key || id.id || '').trim()
          return String(id).trim()
        },
        clearVirtualKeySelection () {
          this.virtualKeyRequestSeq += 1
          this.selectedVirtualKeyId = ''
          this.selectedVirtualKey = ''
          this.virtualKeyExtraOpts = []
          this.virtualKeyRevealError = ''
          this.virtualKeyFetchPromise = null
          this.virtualKeyLoading = false
        },
        async onVirtualKeyChange (id) {
          const virtualKeyId = this.resolveVirtualKeyId(id)
          this.virtualKeyRequestSeq += 1
          this.selectedVirtualKeyId = virtualKeyId
          this.selectedVirtualKey = ''
          this.virtualKeyExtraOpts = []
          this.virtualKeyRevealError = ''
          if (!virtualKeyId) {
            this.clearVirtualKeySelection()
            return ''
          }
          if (!hasPermission({ key: 'ai_virtual_keys_perform_reveal' })) {
            this.virtualKeyRevealError = this.$t('aice.aiproxy.virtual_key_unavailable_hint')
            return ''
          }
          this.virtualKeyLoading = true
          try {
            const entry = await revealVirtualKey(virtualKeyId)
            this.selectedVirtualKey = entry.secret
            this.virtualKeyExtraOpts = entry.name
              ? [{ id: virtualKeyId, name: entry.name }]
              : []
            return entry.secret
          } catch (e) {
            this.virtualKeyRevealError = extractAiproxyError(e) || this.$t('aice.aiproxy.reveal_failed')
            return ''
          } finally {
            this.virtualKeyLoading = false
          }
        },
      },
    },
  }
}, { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  extractAiproxyError: jest.fn(() => ''),
}), { virtual: true })
jest.mock('@Ai/utils/chatContent', () => ({
  extractUpstreamErrorMessage: jest.fn(() => ''),
  splitThinkingContent: jest.fn(content => ({ reasoning: '', content: String(content || '') })),
  normalizeMarkdownTables: jest.fn(content => content),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyClientModelId', () => ({
  buildDeploymentClientModelOptions: jest.fn(() => []),
  defaultClientModelOption: jest.fn(() => ''),
  fetchCategoryMapsForBindings: jest.fn().mockResolvedValue({ byModelKey: {}, byProvider: {} }),
  fetchRoutingClientModelOptions: jest.fn().mockResolvedValue({ options: [] }),
  filterClientModelOptionsByCategory: jest.fn(options => options || []),
  mergeClientModelOptions: jest.fn((...lists) => lists.flatMap(list => Array.isArray(list) ? list : [])),
}), { virtual: true })
jest.mock('@Ai/utils/playgroundCode', () => ({
  buildChatCodeSnippets: jest.fn(() => ({ curl: '', python: '', node: '' })),
}), { virtual: true })
jest.mock('@Ai/utils/anthropicStream', () => ({
  appendAnthropicStreamLine: jest.fn(() => ({ delta: '', state: {} })),
  extractAnthropicResponseText: jest.fn(() => ''),
}), { virtual: true })
jest.mock('@/utils/auth', () => ({
  hasPermission: jest.fn(() => true),
}), { virtual: true })
jest.mock('@Ai/constants/aiModelCategory', () => ({
  resolveModelCategoryFromList: jest.fn(() => ''),
}), { virtual: true })
jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxyVirtualKeySelectParams: jest.fn(() => ({})),
}), { virtual: true })
jest.mock('../ParamsSidebar.vue', () => ({
  name: 'ChatParamsSidebar',
  props: ['temperature', 'topP', 'maxTokens', 'systemPrompt'],
  render: h => h('aside', { class: 'chat-params-sidebar-stub' }),
}))
jest.mock('@Ai/sections/ResourcePlayground/PlaygroundViewCode.vue', () => ({
  name: 'PlaygroundViewCode',
  render: h => h('span', { class: 'playground-view-code-stub' }),
}), { virtual: true })

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0))

function mountChat (propsData = {}) {
  return shallowMount(Chat, {
    propsData: {
      mode: 'chatTest',
      data: { id: 'route-1', categories: ['llm'] },
      resId: 'route-1',
      ...propsData,
    },
    mocks: {
      $t: key => key,
      $te: () => true,
      $moment: () => ({ format: () => '12:00' }),
      $message: { warning: jest.fn(), error: jest.fn(), success: jest.fn() },
    },
    stubs: {
      'a-button': { template: '<button><slot /></button>' },
      'a-textarea': { props: ['value', 'disabled'], template: '<textarea :value="value" :disabled="disabled" />' },
      'a-tooltip': { template: '<span><slot /></span>' },
      'a-tag': { template: '<span><slot /></span>' },
      'a-icon': true,
      icon: true,
      'a-select': { template: '<div><slot /></div>' },
      'a-select-option': true,
      'a-radio-group': { template: '<div><slot /></div>' },
      'a-radio-button': true,
      'a-alert': true,
      'vue-markdown': true,
      'base-select': true,
    },
  })
}

describe('AiChat playground', () => {
  it('shows welcome state with sample prompts and fills input on selection', async () => {
    const wrapper = mountChat()
    await flushPromises()
    expect(wrapper.vm.showWelcome).toBe(true)
    expect(wrapper.find('.chat-welcome').exists()).toBe(true)
    expect(wrapper.vm.welcomeSamples).toHaveLength(3)
    wrapper.vm.selectSamplePrompt('write a quicksort function')
    expect(wrapper.vm.inputMessage).toBe('write a quicksort function')
    wrapper.destroy()
  })

  it('toggles parameter sidebar and resets parameters', async () => {
    const wrapper = mountChat()
    await flushPromises()
    expect(wrapper.vm.showParams).toBe(true)
    expect(wrapper.find('chat-params-sidebar-stub').exists()).toBe(true)
    await wrapper.setData({ showParams: false })
    expect(wrapper.find('chat-params-sidebar-stub').exists()).toBe(false)
    await wrapper.setData({
      showParams: true,
      chatTemperature: 0.2,
      chatTopP: 0.5,
      chatMaxTokens: 512,
      systemPrompt: 'be concise',
    })
    wrapper.vm.onChatParamsChange = jest.fn()
    wrapper.vm.handleResetParams()
    expect(wrapper.vm.chatTemperature).toBe(1)
    expect(wrapper.vm.chatTopP).toBe(1)
    expect(wrapper.vm.chatMaxTokens).toBeUndefined()
    expect(wrapper.vm.systemPrompt).toBe('')
    expect(wrapper.vm.onChatParamsChange).toHaveBeenCalled()
    wrapper.destroy()
  })

  it('sends on Enter and ignores Shift+Enter or IME composing', async () => {
    const wrapper = mountChat()
    await flushPromises()
    await wrapper.setData({ inputMessage: 'hello', chatTestConfig: { url: 'https://gw/v1/chat/completions' } })
    const handleSend = jest.spyOn(wrapper.vm, 'handleSend').mockImplementation(() => {})
    const enterEvent = { key: 'Enter', shiftKey: false, isComposing: false, preventDefault: jest.fn() }
    wrapper.vm.handleComposerKeydown(enterEvent)
    expect(enterEvent.preventDefault).toHaveBeenCalled()
    expect(handleSend).toHaveBeenCalledTimes(1)

    const shiftEnter = { key: 'Enter', shiftKey: true, isComposing: false, preventDefault: jest.fn() }
    wrapper.vm.handleComposerKeydown(shiftEnter)
    expect(shiftEnter.preventDefault).not.toHaveBeenCalled()
    expect(handleSend).toHaveBeenCalledTimes(1)

    const composing = { key: 'Enter', shiftKey: false, isComposing: true, preventDefault: jest.fn() }
    wrapper.vm.handleComposerKeydown(composing)
    expect(composing.preventDefault).not.toHaveBeenCalled()
    expect(handleSend).toHaveBeenCalledTimes(1)
    wrapper.destroy()
  })

  it('reveals virtual key secret when selecting API key in chat test', async () => {
    const { revealVirtualKey } = require('@Ai/utils/aiproxyVirtualKeyApi')
    revealVirtualKey.mockResolvedValue({ secret: 'sk-0123456789abcdef', name: 'glb-test' })
    const wrapper = mountChat()
    await flushPromises()
    await wrapper.vm.onVirtualKeySelectChange('e8d29b93-4023-4b79-875c-be056804049f')
    await flushPromises()
    expect(revealVirtualKey).toHaveBeenCalledWith('e8d29b93-4023-4b79-875c-be056804049f')
    expect(wrapper.vm.selectedVirtualKey).toBe('sk-0123456789abcdef')
    wrapper.destroy()
  })

  it('disables empty submit and shows stop button while loading', async () => {
    const wrapper = mountChat()
    await flushPromises()
    await wrapper.setData({ chatTestConfig: { url: 'https://gw/v1/chat/completions' } })
    expect(wrapper.vm.canSubmit).toBe(false)
    await wrapper.setData({ inputMessage: 'hello' })
    expect(wrapper.vm.canSubmit).toBe(true)
    await wrapper.setData({ loading: true, streamingMessageIndex: 0, messages: [{ role: 'assistant', content: '', time: new Date() }] })
    expect(wrapper.find('.chat-stop-btn').exists()).toBe(true)
    const abort = jest.fn()
    wrapper.vm.abortController = { abort }
    wrapper.vm.handleStop()
    expect(abort).toHaveBeenCalledTimes(1)
    expect(wrapper.vm.abortController).toBeNull()
    wrapper.destroy()
  })
})
