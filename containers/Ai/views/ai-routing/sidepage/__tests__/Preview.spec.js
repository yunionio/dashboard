import { shallowMount } from '@vue/test-utils'
import Preview from '../Preview.vue'

const mockPerformAction = jest.fn()
jest.mock('@/utils/manager', () => ({
  Manager: jest.fn().mockImplementation(() => ({
    performAction: (...args) => mockPerformAction(...args),
    list: jest.fn().mockResolvedValue({ data: { data: [] } }),
  })),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  effectiveStatusMeta: () => null,
  extractAiproxyError: e => String(e || ''),
  parseJsonSafe: v => v,
  strategyTypeOf: () => 'priority',
  unwrapAiproxyActionData: (res, key) => (res && res.data && res.data[key]) || (res && res.data) || {},
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyRoutingStrategy', () => ({
  buildPreviewPayload: form => ({ endpoint: form.endpoint }),
}), { virtual: true })
jest.mock('@Ai/utils/aiModelNames', () => ({
  fetchAiModelBriefMap: jest.fn().mockResolvedValue({
    'model-selected': { id: 'model-selected', model_key: 'gpt-4.1', name: 'GPT 4.1', providerName: 'OpenAI' },
    'model-skipped': { id: 'model-skipped', model_key: 'gpt-4o', name: 'GPT 4o', providerName: 'DeepSeek' },
  }),
  formatAiModelBriefLabel: (meta, fallback) => meta ? `${meta.model_key} · ${meta.providerName}` : fallback,
}), { virtual: true })

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0))

describe('AiRoutingPreview', () => {
  beforeEach(() => {
    mockPerformAction.mockReset().mockResolvedValue({
      data: {
        ai_routing: {
          effective_status: 'available',
          effective_reasons: [],
          strategy: { type: 'priority' },
          selected_target: {
            target_id: 'target-selected-uuid',
            model_id: 'model-selected',
            model_key: 'gpt-4.1',
            priority: 1,
            weight: 10,
          },
          targets: [{
            target_id: 'target-selected-uuid',
            model_id: 'model-selected',
            model_key: 'gpt-4.1',
            priority: 1,
            weight: 10,
          }],
          credentials: [{
            credential_id: 'cred-uuid-1',
            name: 'OpenAI Key',
            priority: 10,
            weight: 5,
            health_status: 'active',
          }],
          skipped_targets: [{
            target_id: 'target-skipped-uuid',
            reason: 'no_usable_credential',
          }],
        },
      },
    })
  })

  it('hides raw target/credential ids and resolves skipped target model label', async () => {
    const wrapper = shallowMount(Preview, {
      propsData: {
        resId: 'route-1',
        data: {
          routing_models: [{
            id: 'target-skipped-uuid',
            ai_model_id: 'model-skipped',
          }],
        },
      },
      mocks: { $t: key => key, $te: () => true },
      stubs: {
        'a-alert': true,
        'a-form-model': { template: '<form><slot /></form>' },
        'a-form-model-item': { props: ['label'], template: '<div>{{ label }}<slot /></div>' },
        'a-select': true,
        'a-button': true,
        'a-descriptions': { template: '<div><slot /></div>' },
        'a-descriptions-item': { props: ['label'], template: '<div>{{ label }}<slot /></div>' },
        'a-divider': true,
        'a-tag': { template: '<span><slot /></span>' },
      },
    })
    await flushPromises()
    const text = wrapper.text()
    expect(text).toContain('gpt-4.1 · OpenAI')
    expect(text).toContain('gpt-4o · DeepSeek')
    expect(text).not.toContain('target:')
    expect(text).not.toContain('target-selected-uuid')
    expect(text).not.toContain('target-skipped-uuid')
    expect(text).not.toContain('cred-uuid-1')
    expect(text).not.toContain('aice.aiproxy.preview.endpoint')
    expect(wrapper.vm.form.endpoint).toBeUndefined()
    wrapper.destroy()
  })
})
