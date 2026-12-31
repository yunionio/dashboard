import {
  buildVirtualKeyCreatePayload,
  buildVirtualKeyLimits,
  buildVirtualKeyUpdatePayload,
  normalizeRouteIds,
  sameRouteIds,
  shouldSetRoutesAfterCreate,
  shouldSetRoutesAfterUpdate,
  virtualKeyAllowsAllRoutes,
  virtualKeyAuthorizesRouting,
  filterVirtualKeysForRouting,
  virtualKeyFormFromData,
} from '../aiproxyVirtualKeyForm'

describe('aiproxyVirtualKeyForm', () => {
  it('maps backend limits/quota to form and back', () => {
    const form = virtualKeyFormFromData({
      allow_all_routes: false,
      authorized_route_ids: ['r1', 'r2'],
      expires_at: '2027-01-02T03:04:05Z',
      limits: {
        max_tokens_per_request: 1024,
        requests_per_minute: 60,
        tokens_per_minute: 5000,
        quota: { unit: 'tokens', amount: 1500000, window: 'day' },
      },
    })
    expect(form.route_ids).toEqual(['r1', 'r2'])
    expect(form.quota_enabled).toBe(true)
    expect(form.quota_unit).toBe('tokens')
    expect(form.quota_amount).toBe(1500000)
    const built = buildVirtualKeyLimits(form)
    expect(built.limits.quota).toEqual({ unit: 'tokens', amount: 1500000, window: 'day' })
    expect(built.limits.tokens_per_minute).toBe(5000)
  })

  it('keeps token quota as integer and only submits token quota', () => {
    const built = buildVirtualKeyLimits({ quota_enabled: true, quota_unit: 'tokens', quota_amount: 123.8, quota_window: 'total' })
    expect(built.limits.quota).toEqual({ unit: 'tokens', amount: 123, window: 'total' })
    const legacyCost = buildVirtualKeyLimits({ quota_enabled: true, quota_unit: 'cost', quota_amount: 1.5, quota_window: 'day' })
    expect(legacyCost.limits.quota).toEqual({ unit: 'tokens', amount: 1, window: 'day' })
    expect(buildVirtualKeyLimits({ quota_enabled: true, quota_amount: 0 }).error).toBe('quota_amount_required')
  })

  it('defaults new virtual keys to allow all routes', () => {
    expect(virtualKeyFormFromData({}).allow_all_routes).toBe(true)
    expect(virtualKeyFormFromData({ allow_all_routes: false }).allow_all_routes).toBe(true)
    expect(virtualKeyFormFromData({ allow_all_routes: true }).allow_all_routes).toBe(true)
    expect(virtualKeyFormFromData({
      allow_all_routes: false,
      authorized_route_ids: ['r1'],
    }).allow_all_routes).toBe(false)
  })

  it('filterVirtualKeysForRouting keeps only route-authorized keys', () => {
    const list = [
      { id: 'k1', allow_all_routes: true },
      { id: 'k2', allow_all_routes: false, authorized_route_ids: ['r1'] },
      { id: 'k3', allow_all_routes: false, authorized_route_ids: ['r2'] },
    ]
    expect(filterVirtualKeysForRouting(list, 'r1').map(k => k.id)).toEqual(['k1', 'k2'])
    expect(filterVirtualKeysForRouting(list, '').map(k => k.id)).toEqual(['k1', 'k2', 'k3'])
  })

  it('virtualKeyAuthorizesRouting matches gateway route auth', () => {
    expect(virtualKeyAuthorizesRouting(null, 'r1')).toBe(false)
    expect(virtualKeyAuthorizesRouting({ allow_all_routes: true }, 'r1')).toBe(true)
    expect(virtualKeyAuthorizesRouting({ allow_all_routes: false, authorized_route_ids: ['r1'] }, 'r1')).toBe(true)
    expect(virtualKeyAuthorizesRouting({ allow_all_routes: false, authorized_route_ids: ['r2'] }, 'r1')).toBe(false)
    expect(virtualKeyAuthorizesRouting({ allow_all_routes: false, authorized_route_ids: [] }, 'r1')).toBe(false)
  })

  it('virtualKeyAllowsAllRoutes treats missing or empty authorized_route_ids as allow all', () => {
    expect(virtualKeyAllowsAllRoutes({})).toBe(true)
    expect(virtualKeyAllowsAllRoutes({ allow_all_routes: false })).toBe(true)
    expect(virtualKeyAllowsAllRoutes({ allow_all_routes: false, authorized_route_ids: [] })).toBe(true)
    expect(virtualKeyAllowsAllRoutes({ allow_all_routes: true, authorized_route_ids: ['r1'] })).toBe(true)
    expect(virtualKeyAllowsAllRoutes({ allow_all_routes: false, authorized_route_ids: ['r1'] })).toBe(false)
  })

  it('defaults quota unit to tokens', () => {
    expect(virtualKeyFormFromData({}).quota_unit).toBe('tokens')
    const form = virtualKeyFormFromData({ limits: { quota: { unit: 'cost', amount: 1500000, window: 'day' } } })
    expect(form.quota_enabled).toBe(false)
    expect(form.quota_unit).toBe('tokens')
  })

  it('always sends numeric limits on update to clear old values', () => {
    const { data } = buildVirtualKeyUpdatePayload({
      allow_all_routes: true,
      max_tokens_per_request: undefined,
      requests_per_minute: 0,
      tokens_per_minute: undefined,
    })
    expect(data.limits).toEqual({
      max_tokens_per_request: 0,
      requests_per_minute: 0,
      tokens_per_minute: 0,
    })
    expect(data.expires_at).toBeUndefined()
  })

  it('builds create payload with expires_at and allow_all', () => {
    const { data } = buildVirtualKeyCreatePayload({
      generate_name: 'vk',
      allow_all_routes: true,
      expires_at: '2027-01-02T03:04:05Z',
      max_tokens_per_request: 100,
    })
    expect(data.allow_all_routes).toBe(true)
    expect(data.expires_at).toBe('2027-01-02T03:04:05Z')
    expect(data.limits.max_tokens_per_request).toBe(100)
  })

  it('decides when to call set-routes', () => {
    expect(shouldSetRoutesAfterCreate({ allow_all_routes: true, route_ids: ['r1'] })).toBe(false)
    expect(shouldSetRoutesAfterCreate({ allow_all_routes: false, route_ids: [] })).toBe(false)
    expect(shouldSetRoutesAfterCreate({ allow_all_routes: false, route_ids: ['r1'] })).toBe(true)
    expect(shouldSetRoutesAfterUpdate({ allow_all_routes: false, route_ids: ['r1'] }, {
      allow_all_routes: true,
      authorized_route_ids: [],
    })).toBe(true)
    expect(shouldSetRoutesAfterUpdate({ allow_all_routes: false, route_ids: ['r1'] }, {
      allow_all_routes: false,
      authorized_route_ids: ['r1'],
    })).toBe(false)
    expect(shouldSetRoutesAfterUpdate({ allow_all_routes: false, route_ids: [] }, {
      allow_all_routes: false,
      authorized_route_ids: ['r1'],
    })).toBe(true)
    expect(normalizeRouteIds(['r1', ' r1 ', 'r2', ''])).toEqual(['r1', 'r2'])
    expect(sameRouteIds(['a', 'b'], ['b', 'a'])).toBe(true)
  })
})
