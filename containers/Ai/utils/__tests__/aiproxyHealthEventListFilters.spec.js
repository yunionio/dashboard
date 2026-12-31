import {
  buildAiproxyHealthEventFilterOptions,
  mergeAiproxyHealthEventQueryParams,
  omittedAiproxyHealthEventFilterKeys,
} from '../aiproxyHealthEventListFilters'

const mockVm = () => ({
  $t: key => key,
  $store: { getters: { scope: 'project' } },
  healthEventCredentialNameToId: { credA: 'key-1' },
  params: {},
  hideScope: false,
})

describe('aiproxyHealthEventListFilters', () => {
  it('omits locked keys for route sidepage context', () => {
    const omitted = omittedAiproxyHealthEventFilterKeys(
      { route_id: 'r1' },
      { hideScope: true },
    )
    expect(omitted).toEqual(expect.arrayContaining(['route_id', 'scope_type', 'scope_id']))
  })

  it('builds filter options with event_type items', () => {
    const opts = buildAiproxyHealthEventFilterOptions(mockVm(), { omitKeys: [] })
    expect(opts.event_type.items.length).toBeGreaterThan(0)
    expect(opts.scope_id.label).toBe('aice.aiproxy.observability.scope_id')
    expect(opts.scope_id.distinctField).toBeUndefined()
    expect(opts.provider_id).toBeUndefined()
    expect(opts.model_id).toBeUndefined()
  })

  it('merges list filter into API params', () => {
    const out = mergeAiproxyHealthEventQueryParams(
      {
        event_type: 'recovered',
        reason_class: 'success',
        request_id: 'req-1',
        credential_name: 'credA',
      },
      {
        baseParams: { route_id: 'r1' },
        timeFilters: { range: '1d', start: '', end: '' },
        nameResolvers: {
          credentialIdForName: name => (name === 'credA' ? 'key-1' : ''),
        },
      },
    )
    expect(out.route_id).toBe('r1')
    expect(out.event_type).toBe('recovered')
    expect(out.credential_id).toBe('key-1')
    expect(out.since).toBeTruthy()
    expect(out.until).toBeTruthy()
  })
})