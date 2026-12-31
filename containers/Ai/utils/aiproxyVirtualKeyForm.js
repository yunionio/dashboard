function positiveIntOrZero (value) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
}

export function normalizeDateInput (value) {
  if (!value) return undefined
  if (typeof value === 'string') return value
  if (typeof value.format === 'function') return value.format('YYYY-MM-DDTHH:mm:ssZ')
  return undefined
}

export function normalizeRouteIds (list) {
  if (!Array.isArray(list)) return []
  const seen = new Set()
  const out = []
  list.forEach(item => {
    const v = String(item || '').trim()
    if (!v || seen.has(v)) return
    seen.add(v)
    out.push(v)
  })
  return out
}

/** 未返回或空的 authorized_route_ids 视为授权全部路由 */
export function virtualKeyAllowsAllRoutes (record = {}) {
  if (!record || typeof record !== 'object') return true
  if (record.allow_all_routes === true) return true
  return normalizeRouteIds(record.authorized_route_ids).length === 0
}

/** 与网关鉴权一致：allow_all_routes 或 authorized_route_ids 包含目标路由 */
export function virtualKeyAuthorizesRouting (record, routingId) {
  const routeId = String(routingId || '').trim()
  if (!routeId || !record || typeof record !== 'object') return false
  if (record.allow_all_routes === true) return true
  return normalizeRouteIds(record.authorized_route_ids).includes(routeId)
}

/** List mapper for base-select: only keys authorized for the given routing. */
export function filterVirtualKeysForRouting (list, routingId) {
  const routeId = String(routingId || '').trim()
  if (!routeId) return Array.isArray(list) ? list : []
  return (list || []).filter(row => virtualKeyAuthorizesRouting(row, routeId))
}

export function sameRouteIds (a, b) {
  const left = normalizeRouteIds(a).slice().sort()
  const right = normalizeRouteIds(b).slice().sort()
  if (left.length !== right.length) return false
  return left.every((v, idx) => v === right[idx])
}

export function virtualKeyFormFromData (data = {}) {
  const source = data || {}
  const limits = source.limits || {}
  const quota = limits.quota || null
  const quotaAmount = quota && quota.unit === 'tokens' && Number(quota.amount) > 0
    ? Number(quota.amount)
    : undefined
  const routeIds = normalizeRouteIds(source.authorized_route_ids || source.route_ids)
  return {
    generate_name: '',
    allow_all_routes: virtualKeyAllowsAllRoutes(source),
    route_ids: routeIds,
    expires_at: normalizeDateInput(data.expires_at),
    max_tokens_per_request: limits.max_tokens_per_request || undefined,
    requests_per_minute: limits.requests_per_minute || undefined,
    tokens_per_minute: limits.tokens_per_minute || undefined,
    allowed_ai_provider_ids: Array.isArray(limits.allowed_ai_provider_ids)
      ? [...limits.allowed_ai_provider_ids]
      : [],
    quota_enabled: !!quotaAmount,
    quota_unit: 'tokens',
    quota_window: (quota && quota.window) || 'total',
    quota_amount: quotaAmount,
  }
}

// Builds the limits payload; returns { limits } or { error }.
export function buildVirtualKeyLimits (form = {}) {
  const limits = {
    max_tokens_per_request: positiveIntOrZero(form.max_tokens_per_request),
    requests_per_minute: positiveIntOrZero(form.requests_per_minute),
    tokens_per_minute: positiveIntOrZero(form.tokens_per_minute),
  }
  if (Array.isArray(form.allowed_ai_provider_ids) && form.allowed_ai_provider_ids.length) {
    limits.allowed_ai_provider_ids = [...form.allowed_ai_provider_ids]
  }
  if (form.quota_enabled) {
    const raw = Number(form.quota_amount)
    if (!Number.isFinite(raw) || raw <= 0) return { error: 'quota_amount_required' }
    const amount = Math.floor(raw)
    if (amount <= 0) return { error: 'quota_amount_required' }
    limits.quota = {
      unit: 'tokens',
      amount,
      window: form.quota_window || 'total',
    }
  }
  return { limits }
}

export function buildVirtualKeyCreatePayload (form = {}) {
  const result = buildVirtualKeyLimits(form)
  if (result.error) return result
  const data = {
    generate_name: form.generate_name,
    allow_all_routes: !!form.allow_all_routes,
    limits: result.limits,
  }
  const expiresAt = normalizeDateInput(form.expires_at)
  if (expiresAt) data.expires_at = expiresAt
  return { data }
}

export function buildVirtualKeyUpdatePayload (form = {}) {
  const result = buildVirtualKeyLimits(form)
  if (result.error) return result
  const data = {
    allow_all_routes: !!form.allow_all_routes,
    limits: result.limits,
  }
  const expiresAt = normalizeDateInput(form.expires_at)
  // Backend update currently cannot clear a stored expires_at; only set/update when provided.
  if (expiresAt) data.expires_at = expiresAt
  return { data }
}

export function shouldSetRoutesAfterCreate (form = {}) {
  return !form.allow_all_routes && normalizeRouteIds(form.route_ids).length > 0
}

export function shouldSetRoutesAfterUpdate (form = {}, original = {}) {
  if (form.allow_all_routes) return false
  const prev = original || {}
  const prevAllowAll = prev.allow_all_routes === true
  if (prevAllowAll) return true
  return !sameRouteIds(form.route_ids, prev.authorized_route_ids || prev.route_ids)
}
