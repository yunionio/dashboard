import { shallowMount } from '@vue/test-utils'
import AiproxyVirtualKeySelectMixin from '../aiproxyVirtualKeySelectMixin'

const mockRevealVirtualKey = jest.fn()
const mockHasPermission = jest.fn()

jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxyVirtualKeySelectParams: () => ({}),
}), { virtual: true })
jest.mock('@/utils/auth', () => ({
  hasPermission: (...args) => mockHasPermission(...args),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyEndpoint', () => ({
  isPlaceholderApiKey: value => /<YOUR_API_KEY>|<virtual-key>/.test(String(value || '')),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyVirtualKeyApi', () => ({
  revealVirtualKey: (...args) => mockRevealVirtualKey(...args),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  extractAiproxyError: error => (error && error.message) || '',
}), { virtual: true })

const Wrapper = {
  mixins: [AiproxyVirtualKeySelectMixin],
  render (h) {
    return h('div')
  },
}

function mountMixin () {
  return shallowMount(Wrapper, {
    mocks: {
      $t: key => key,
    },
  })
}

describe('AiproxyVirtualKeySelectMixin', () => {
  beforeEach(() => {
    mockRevealVirtualKey.mockReset()
    mockHasPermission.mockReset()
    mockHasPermission.mockReturnValue(true)
  })

  it('auto reveals the secret when selecting a virtual key', async () => {
    mockRevealVirtualKey.mockResolvedValue({ secret: 'sk-0123456789abcdef', name: 'app-key' })
    const wrapper = mountMixin()
    const pending = wrapper.vm.onVirtualKeyChange('vk-1')
    expect(wrapper.vm.virtualKeyLoading).toBe(true)
    expect(wrapper.vm.selectedVirtualKey).toBe('')
    await pending
    expect(mockRevealVirtualKey).toHaveBeenCalledWith('vk-1')
    expect(wrapper.vm.selectedVirtualKey).toBe('sk-0123456789abcdef')
    expect(wrapper.vm.virtualKeyExtraOpts).toEqual([{ id: 'vk-1', name: 'app-key' }])
    expect(wrapper.vm.virtualKeyLoading).toBe(false)
    expect(wrapper.vm.virtualKeyRevealError).toBe('')
    expect(wrapper.vm.virtualKeyFetchPromise).toBeNull()
    wrapper.destroy()
  })

  it('records reveal errors without exposing a secret', async () => {
    mockRevealVirtualKey.mockRejectedValue(new Error('forbidden'))
    const wrapper = mountMixin()
    await wrapper.vm.onVirtualKeyChange('vk-2')
    expect(wrapper.vm.selectedVirtualKey).toBe('')
    expect(wrapper.vm.virtualKeyRevealError).toBe('forbidden')
    expect(wrapper.vm.virtualKeyLoading).toBe(false)
    wrapper.destroy()
  })

  it('resets state and skips reveal when clearing the selection', async () => {
    mockRevealVirtualKey.mockResolvedValue({ secret: 'sk-0123456789abcdef', name: 'app-key' })
    const wrapper = mountMixin()
    await wrapper.vm.onVirtualKeyChange('vk-1')
    mockRevealVirtualKey.mockClear()
    await wrapper.vm.onVirtualKeyChange('')
    expect(mockRevealVirtualKey).not.toHaveBeenCalled()
    expect(wrapper.vm.selectedVirtualKeyId).toBe('')
    expect(wrapper.vm.selectedVirtualKey).toBe('')
    expect(wrapper.vm.virtualKeyRevealError).toBe('')
    expect(wrapper.vm.virtualKeyLoading).toBe(false)
    wrapper.destroy()
  })

  it('reports an unavailable error when reveal permission is missing', async () => {
    mockHasPermission.mockReturnValue(false)
    const wrapper = mountMixin()
    await wrapper.vm.onVirtualKeyChange('vk-3')
    expect(mockRevealVirtualKey).not.toHaveBeenCalled()
    expect(wrapper.vm.selectedVirtualKey).toBe('')
    expect(wrapper.vm.virtualKeyRevealError).toBe('aice.aiproxy.virtual_key_unavailable_hint')
    wrapper.destroy()
  })
})
