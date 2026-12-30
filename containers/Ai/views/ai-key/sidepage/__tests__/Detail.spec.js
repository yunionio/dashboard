import { shallowMount } from '@vue/test-utils'
import { hasPermission } from '@/utils/auth'
import { revealAiKey } from '@Ai/utils/aiproxyKeyApi'
import Detail from '../Detail.vue'

jest.mock('@/utils/common/tableColumn', () => ({
  getEnabledTableColumn: () => ({ field: 'enabled', title: 'enabled' }),
  getProjectTableColumn: () => ({ field: 'project', title: 'project' }),
  getTimeTableColumn: () => ({ field: 'created_at', title: 'created_at' }),
}), { virtual: true })
jest.mock('@Ai/mixins/aiproxyProviderLinkDetailMixin', () => ({ default: {} }), { virtual: true })
jest.mock('@Ai/utils/aiproxyLlmLinkColumns', () => ({
  getAiProviderDetailField: () => ({ field: 'ai_provider_id', title: 'provider' }),
}), { virtual: true })
jest.mock('@/utils/auth', () => ({
  hasPermission: jest.fn(() => true),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyKeyApi', () => ({
  revealAiKey: jest.fn(),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  extractAiproxyError: err => (err && err.message) || '',
  keyHealthStatusMeta: () => ({ color: 'green', labelKey: 'health.key' }),
  credentialSourceLabel: value => value || 'manual',
}), { virtual: true })

function mountDetail (data = { id: 'key-1', name: 'deepseek-prod-key', priority: 10, weight: 80 }) {
  return shallowMount(Detail, {
    propsData: {
      data,
      onManager: jest.fn(),
    },
    mocks: {
      $t: key => key,
      $moment: () => ({ format: () => '' }),
      $message: { error: jest.fn() },
    },
    stubs: {
      detail: true,
    },
  })
}

describe('AiKeyDetail', () => {
  beforeEach(() => {
    hasPermission.mockReset()
    hasPermission.mockReturnValue(true)
    revealAiKey.mockReset()
  })

  it('shows credential priority and weight fields', () => {
    const vm = {
      data: { priority: 10, weight: 80 },
      $t: key => key,
      $createElement: () => ({}),
      aiProviderDetailName: 'provider',
      aiProviderDetailKey: 'custom',
      $moment: () => ({ format: () => '' }),
    }
    const fields = Detail.computed.baseInfo.call(vm)
    const priority = fields.find(col => col.field === 'priority')
    const weight = fields.find(col => col.field === 'weight')
    expect(priority).toBeTruthy()
    expect(weight).toBeTruthy()
    expect(priority.title).toBe('aice.aiproxy.credential_priority')
    expect(weight.title).toBe('aice.aiproxy.credential_weight')
    expect(priority.formatter({ row: {} })).toBe(100)
    expect(priority.formatter({ row: { priority: 10 } })).toBe(10)
    expect(weight.formatter({ row: {} })).toBe(1)
    expect(weight.formatter({ row: { weight: 80 } })).toBe(80)
  })

  it('reveals and hides the upstream credential secret', async () => {
    revealAiKey.mockResolvedValue({ id: 'key-1', secret: 'custom-upstream-secret' })
    const wrapper = mountDetail()
    expect(wrapper.vm.canRevealKey).toBe(true)
    expect(wrapper.vm.revealedSecret).toBe('')

    await wrapper.vm.handleReveal()
    expect(revealAiKey).toHaveBeenCalledWith('key-1')
    expect(wrapper.vm.revealedSecret).toBe('custom-upstream-secret')
    expect(wrapper.vm.revealError).toBe('')

    wrapper.vm.toggleReveal()
    expect(wrapper.vm.revealedSecret).toBe('')
    expect(wrapper.vm.revealError).toBe('')
    wrapper.destroy()
  })

  it('hides reveal when permission is missing and skips API call', async () => {
    hasPermission.mockReturnValue(false)
    const wrapper = mountDetail()
    expect(wrapper.vm.canRevealKey).toBe(false)
    expect(hasPermission).toHaveBeenCalledWith({ key: 'ai_keys_perform_reveal' })
    await wrapper.vm.handleReveal()
    expect(revealAiKey).not.toHaveBeenCalled()
    expect(wrapper.vm.revealedSecret).toBe('')
    wrapper.destroy()
  })

  it('reports reveal errors without keeping a previous secret', async () => {
    revealAiKey.mockRejectedValue(new Error('forbidden'))
    const wrapper = mountDetail()
    wrapper.vm.revealedSecret = 'stale-secret'
    await wrapper.vm.handleReveal()
    expect(wrapper.vm.revealedSecret).toBe('')
    expect(wrapper.vm.revealError).toBe('forbidden')
    expect(wrapper.vm.$message.error).toHaveBeenCalledWith('forbidden')
    wrapper.destroy()
  })

  it('clears the revealed secret when switching credential and on destroy', async () => {
    revealAiKey.mockResolvedValue({ id: 'key-1', secret: 'custom-upstream-secret' })
    const wrapper = mountDetail()
    await wrapper.vm.handleReveal()
    expect(wrapper.vm.revealedSecret).toBe('custom-upstream-secret')
    await wrapper.setProps({ data: { id: 'key-2', name: 'other-key' } })
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.revealedSecret).toBe('')
    expect(wrapper.vm.revealError).toBe('')

    await wrapper.vm.handleReveal()
    expect(wrapper.vm.revealedSecret).toBe('custom-upstream-secret')
    wrapper.destroy()
    expect(wrapper.vm.revealedSecret).toBe('')
  })
})
