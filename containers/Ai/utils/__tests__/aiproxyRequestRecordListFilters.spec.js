import {
  buildAiproxyRequestRecordFilterOptions,
  defaultAiproxyRequestRecordListFilter,
  mergeAiproxyRequestRecordQueryParams,
  omittedAiproxyRequestRecordFilterKeys,
} from '../aiproxyRequestRecordListFilters'

describe('aiproxyRequestRecordListFilters', () => {
  it('defaults usage range to 1d', () => {
    expect(defaultAiproxyRequestRecordListFilter()).toEqual({})
  })

  it('omits fixed sidepage filter keys', () => {
    expect(omittedAiproxyRequestRecordFilterKeys({
      route_id: 'route-1',
      api_key_id: 'key-1',
      provider_id: 'p-1',
    })).toEqual(['route_id', 'api_key_name', 'provider_name'])
  })

  it('builds distinct name filters without duplicate id filters', () => {
    const vm = {
      $t: key => key,
      $store: { getters: { scope: 'system' } },
    }
    const opts = buildAiproxyRequestRecordFilterOptions(vm, { omitKeys: ['route_id'] })
    expect(opts.route_id).toBeUndefined()
    expect(opts.request_id.label).toBe('aice.aiproxy.request_id')
    expect(opts.trace_id.label).toBe('aice.aiproxy.trace_id')
    expect(opts.status.items).toHaveLength(3)
    expect(opts.model_key.distinctField.key).toBe('model')
    expect(opts.api_key_name.fetchMethod).toEqual(expect.any(Function))
    expect(opts.api_key_id).toBeUndefined()
    expect(opts.credential_id).toBeUndefined()
    expect(opts.model_id).toBeUndefined()
    expect(opts.provider_id).toBeUndefined()
  })

  it('merges list filters with fixed params and bool fields', () => {
    const query = mergeAiproxyRequestRecordQueryParams({
      api_key_name: ['main-key'],
      status: ['success'],
      is_test: ['false'],
      has_fallback: ['true'],
    }, {
      baseParams: { route_id: 'route-1', target_id: 'target-1' },
      timeFilters: { range: '7d', start: '', end: '' },
      nameResolvers: {
        apiKeyIdForName: name => (name === 'main-key' ? 'key-1' : ''),
      },
    })
    expect(query.route_id).toBe('route-1')
    expect(query.target_id).toBe('target-1')
    expect(query.api_key_id).toBe('key-1')
    expect(query.status).toBe('success')
    expect(query.is_test).toBe(false)
    expect(query.has_fallback).toBe(true)
    expect(query.since).toBeTruthy()
    expect(query.until).toBeTruthy()
  })
})