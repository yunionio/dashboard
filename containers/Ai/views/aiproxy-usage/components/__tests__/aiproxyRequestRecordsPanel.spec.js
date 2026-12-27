import { shallowMount } from '@vue/test-utils'
import AiproxyRequestRecordsPanel from '../AiproxyRequestRecordsPanel.vue'
import AiproxyObservabilityFilterBar from '../AiproxyObservabilityFilterBar.vue'
import { buildDefaultFilters } from '../../constants'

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
jest.mock('@Ai/components/AiproxyRequestRecordTable', () => ({
  name: 'AiproxyRequestRecordTable',
  render (h) { return h('div') },
}), { virtual: true })

const STUBS = {
  'usage-toolbar': true,
  'aiproxy-observability-filter-bar': true,
  'aiproxy-request-record-table': true,
  'a-form-model': true,
  'a-form-model-item': true,
  'a-input': true,
  'a-select': true,
  'a-button': true,
  'base-select': true,
}

function mountPanel (params = {}) {
  return shallowMount(AiproxyRequestRecordsPanel, {
    propsData: {
      id: 'AiRoutingRequestRecordTableForSidePage',
      params,
    },
    mocks: { $t: key => key },
    stubs: STUBS,
  })
}

describe('AiproxyRequestRecordsPanel', () => {
  it('merges request filters with fixed route params and time window', () => {
    const wrapper = mountPanel({ route_id: 'route-1', target_id: 'target-1' })
    expect(wrapper.vm.hiddenRequestFields).toEqual(['route_id'])
    expect(wrapper.vm.requestParamsApplied.route_id).toBe('route-1')
    expect(wrapper.vm.requestParamsApplied.target_id).toBe('target-1')
    expect(wrapper.vm.requestParamsApplied.since).toBeTruthy()
    expect(wrapper.vm.requestParamsApplied.until).toBeTruthy()

    wrapper.vm.applyRequestFilters({
      api_key_id: 'key-1',
      route_id: 'another-route',
      credential_id: 'cred-1',
      status: 'success',
      is_test: 'false',
      has_fallback: 'true',
      model_id: 'model-1',
    })
    const params = wrapper.vm.requestParamsApplied
    expect(params.route_id).toBe('route-1')
    expect(params.target_id).toBe('target-1')
    expect(params.api_key_id).toBe('key-1')
    expect(params.credential_id).toBe('cred-1')
    expect(params.status).toBe('success')
    expect(params.model_id).toBe('model-1')
    expect(params.is_test).toBe(false)
    expect(params.has_fallback).toBe(true)

    wrapper.vm.onTimeFiltersUpdate({ ...buildDefaultFilters(), range: '7d' })
    expect(wrapper.vm.requestParamsApplied.since).not.toBe(params.since)
    expect(wrapper.vm.requestParamsApplied.until).toBeTruthy()

    wrapper.vm.resetRequestFilters()
    expect(wrapper.vm.requestParamsApplied.api_key_id).toBeUndefined()
    expect(wrapper.vm.requestParamsApplied.route_id).toBe('route-1')
    expect(wrapper.vm.requestParamsApplied.target_id).toBe('target-1')
    wrapper.destroy()
  })

  it('hides filter fields that are fixed by base params', () => {
    const wrapper = mountPanel({ route_id: 'route-1', api_key_id: 'key-1', provider_id: 'provider-1' })
    expect(wrapper.vm.hiddenRequestFields).toEqual(['route_id', 'api_key_id', 'provider_id'])
    expect(wrapper.vm.buildRequestParams({ route_id: 'other' })).toMatchObject({
      route_id: 'route-1',
      api_key_id: 'key-1',
      provider_id: 'provider-1',
    })
    wrapper.destroy()
  })

  it('shows fixed api key and provider filters without allowing modification', () => {
    const apiKeyWrapper = shallowMount(AiproxyRequestRecordsPanel, {
      propsData: {
        params: { route_id: 'route-1', api_key_id: 'key-1' },
        fixedFilterLabels: { api_key_id: 'main-key' },
      },
      mocks: { $t: key => key },
      stubs: STUBS,
    })
    expect(apiKeyWrapper.vm.hiddenRequestFields).toEqual(['route_id'])
    expect(apiKeyWrapper.vm.lockedRequestFields).toEqual({ api_key_id: 'main-key' })
    apiKeyWrapper.vm.applyRequestFilters({ api_key_id: 'other-key', status: 'success' })
    expect(apiKeyWrapper.vm.requestParamsApplied.api_key_id).toBe('key-1')
    expect(apiKeyWrapper.vm.requestParamsApplied.route_id).toBe('route-1')
    apiKeyWrapper.vm.resetRequestFilters()
    expect(apiKeyWrapper.vm.requestParamsApplied.api_key_id).toBe('key-1')
    expect(apiKeyWrapper.vm.requestParamsApplied.status).toBeUndefined()
    apiKeyWrapper.destroy()

    const providerWrapper = shallowMount(AiproxyRequestRecordsPanel, {
      propsData: {
        params: { provider_id: 'provider-1' },
        fixedFilterLabels: { provider_id: 'Provider A' },
      },
      mocks: { $t: key => key },
      stubs: STUBS,
    })
    expect(providerWrapper.vm.hiddenRequestFields).toEqual([])
    expect(providerWrapper.vm.lockedRequestFields).toEqual({ provider_id: 'Provider A' })
    providerWrapper.vm.applyRequestFilters({ provider_id: 'provider-2', credential_id: 'cred-1' })
    expect(providerWrapper.vm.requestParamsApplied.provider_id).toBe('provider-1')
    expect(providerWrapper.vm.requestParamsApplied.credential_id).toBe('cred-1')
    providerWrapper.destroy()
  })

  it('shows fixed route and target labels and keeps target params locked', () => {
    const wrapper = shallowMount(AiproxyRequestRecordsPanel, {
      propsData: {
        params: { route_id: 'route-1', target_id: 'target-1' },
        fixedFilterLabels: {
          route_id: 'baidu-deepseek',
          target_id: 'deepseek-v4.1-flash · baidu',
        },
      },
      mocks: { $t: key => key },
      stubs: STUBS,
    })
    expect(wrapper.vm.hiddenRequestFields).toEqual([])
    expect(wrapper.vm.lockedRequestFields).toEqual({
      route_id: 'baidu-deepseek',
      target_id: 'deepseek-v4.1-flash · baidu',
    })
    wrapper.vm.applyRequestFilters({ target_id: 'other-target', status: 'success' })
    expect(wrapper.vm.requestParamsApplied.route_id).toBe('route-1')
    expect(wrapper.vm.requestParamsApplied.target_id).toBe('target-1')
    expect(wrapper.vm.requestParamsApplied.status).toBe('success')
    wrapper.vm.resetRequestFilters()
    expect(wrapper.vm.requestParamsApplied.route_id).toBe('route-1')
    expect(wrapper.vm.requestParamsApplied.target_id).toBe('target-1')
    wrapper.destroy()
  })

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
