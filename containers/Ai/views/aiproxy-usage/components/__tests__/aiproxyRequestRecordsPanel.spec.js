import { shallowMount } from '@vue/test-utils'
import AiproxyObservabilityFilterBar from '../AiproxyObservabilityFilterBar.vue'

jest.mock('@/components/DateTime', () => ({ name: 'DateTime', render (h) { return h('div') } }))
jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxyResourceScope: () => 'system',
  getAiproxyVirtualKeySelectParams: () => ({}),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  HEALTH_EVENT_TYPES: [],
  REASON_CLASSES: [],
  healthEventTypeLabel: value => value,
  reasonClassLabel: value => value,
  requestStatusLabel: value => value,
  scopeTypeLabel: value => value,
}), { virtual: true })

const STUBS = {
  'usage-toolbar': true,
  'a-form-model': true,
  'a-form-model-item': true,
  'a-input': true,
  'a-select': true,
  'a-button': true,
  'base-select': true,
}

describe('AiproxyObservabilityFilterBar (requests)', () => {
  it('supports hidden and locked fields in the reusable request filter bar', () => {
    const wrapper = shallowMount(AiproxyObservabilityFilterBar, {
      propsData: {
        mode: 'requests',
        value: { route_id: '', api_key_id: '', provider_id: 'provider-1' },
        hiddenFields: ['route_id', 'api_key_id'],
        lockedFields: { provider_id: 'Provider A' },
      },
      mocks: { $t: key => key },
      stubs: STUBS,
    })
    expect(wrapper.vm.isFieldHidden('route_id')).toBe(true)
    expect(wrapper.vm.isFieldHidden('api_key_id')).toBe(true)
    expect(wrapper.vm.isFieldLocked('provider_id')).toBe(true)
    expect(wrapper.vm.lockedFieldLabel('provider_id')).toBe('Provider A')
    expect(wrapper.vm.isFieldHidden('status')).toBe(false)
    expect(wrapper.vm.activeAdvancedCount).toBe(0)
    wrapper.destroy()

    const targetWrapper = shallowMount(AiproxyObservabilityFilterBar, {
      propsData: {
        mode: 'requests',
        value: {},
        lockedFields: {
          route_id: 'baidu-deepseek',
          attempt_target_id: 'deepseek-v4.1-flash · baidu',
        },
      },
      mocks: { $t: key => key },
      stubs: STUBS,
    })
    expect(targetWrapper.vm.isFieldLocked('route_id')).toBe(true)
    expect(targetWrapper.vm.lockedFieldLabel('route_id')).toBe('baidu-deepseek')
    expect(targetWrapper.vm.lockedTargetLabel).toBe('deepseek-v4.1-flash · baidu')
    targetWrapper.destroy()

    const advancedWrapper = shallowMount(AiproxyObservabilityFilterBar, {
      propsData: {
        mode: 'requests',
        value: {
          request_id: 'req-1',
          provider_id: 'provider-1',
          has_fallback: 'true',
        },
      },
      mocks: { $t: key => key },
      stubs: STUBS,
    })
    expect(advancedWrapper.vm.activeAdvancedCount).toBe(1)
    advancedWrapper.destroy()
  })
})