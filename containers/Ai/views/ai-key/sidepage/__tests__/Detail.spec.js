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
jest.mock('@Ai/utils/aiproxyUtils', () => ({
  maskSecret: value => `masked:${value}`,
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  keyHealthStatusMeta: () => ({ color: 'green', labelKey: 'health.key' }),
  credentialSourceLabel: value => value || 'manual',
}), { virtual: true })

describe('AiKeyDetail', () => {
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
})
