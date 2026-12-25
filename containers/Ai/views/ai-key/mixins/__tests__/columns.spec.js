import ColumnsMixin from '../columns'

jest.mock('@/utils/common/tableColumn', () => ({
  getNameDescriptionTableColumn: () => ({ field: 'name', title: 'name' }),
  getEnabledTableColumn: () => ({ field: 'enabled', title: 'enabled' }),
  getProjectTableColumn: () => ({ field: 'project', title: 'project' }),
  getTimeTableColumn: () => ({ field: 'created_at', title: 'created_at' }),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyLlmLinkColumns', () => ({
  getAiProviderLinkColumn: () => ({ field: 'ai_provider_id', title: 'provider' }),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  keyHealthStatusMeta: () => ({ color: 'green', labelKey: 'health.key' }),
}), { virtual: true })

describe('ai-key list columns', () => {
  it('renders credential priority and weight columns', () => {
    const vm = {
      $t: key => key,
      $createElement: () => ({}),
      onManager: () => {},
      list: {},
    }
    ColumnsMixin.created.call(vm)
    const priority = vm.columns.find(col => col.field === 'priority')
    const weight = vm.columns.find(col => col.field === 'weight')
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
