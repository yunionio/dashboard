export const ROUTE_STRATEGY_TYPE_PRIORITY = 'priority'
export const ROUTE_STRATEGY_TYPE_DECISION = 'decision'

export const ROUTE_STRATEGY_MAX_TARGETS = 32
export const ROUTE_STRATEGY_MAX_ATTEMPTS_MAX = 8
export const ROUTE_STRATEGY_MAX_REQUEST_TIMEOUT = 3600
export const ROUTE_STRATEGY_MIN_DECISION_TIMEOUT = 1
export const ROUTE_STRATEGY_MAX_DECISION_TIMEOUT = 30

export function defaultStrategyForm () {
  return {
    type: ROUTE_STRATEGY_TYPE_PRIORITY,
    model_id: '',
    preference: 'balanced',
    timeout_seconds: 3,
    on_error: 'priority',
    max_attempts: 3,
    request_timeout_seconds: 0,
  }
}

export function strategyFormFromData (data = {}) {
  const base = defaultStrategyForm()
  const strategy = data.strategy
  if (strategy && typeof strategy === 'object' && String(strategy.type || '').trim()) {
    return {
      ...base,
      type: String(strategy.type).toLowerCase() === ROUTE_STRATEGY_TYPE_DECISION ? ROUTE_STRATEGY_TYPE_DECISION : ROUTE_STRATEGY_TYPE_PRIORITY,
      model_id: strategy.model_id || '',
      preference: strategy.preference || 'balanced',
      timeout_seconds: strategy.timeout_seconds || 3,
      on_error: strategy.on_error || 'priority',
      max_attempts: strategy.max_attempts || 3,
      request_timeout_seconds: strategy.request_timeout_seconds || 0,
    }
  }
  return base
}

export function strategyFormFromStrategy (strategy) {
  return strategyFormFromData({ strategy })
}

export function validateRoutingTargets (models = [], maxTargets = ROUTE_STRATEGY_MAX_TARGETS) {
  if (!Array.isArray(models) || !models.length) return 'models_required'
  if (models.length > maxTargets) return 'models_too_many'
  const seen = new Set()
  for (const item of models) {
    const modelId = String(item?.ai_model_id || '').trim()
    if (!modelId) continue
    if (seen.has(modelId)) return 'models_duplicate_target'
    seen.add(modelId)
  }
  return null
}

export function strategyTargetError (form = {}, targetModelIds = []) {
  if (String(form.type || '').toLowerCase() !== ROUTE_STRATEGY_TYPE_DECISION) return null
  const modelId = String(form.model_id || '').trim()
  if (!modelId) return 'strategy_decision_model_required'
  const ids = (targetModelIds || []).map(id => String(id || '').trim()).filter(Boolean)
  if (ids.includes(modelId)) return 'strategy_decision_model_conflict'
  return null
}

// Builds the typed strategy payload; returns { strategy } or { error }.
export function buildStrategyFormPayload (form = {}) {
  const type = String(form.type || ROUTE_STRATEGY_TYPE_PRIORITY).toLowerCase() === ROUTE_STRATEGY_TYPE_DECISION
    ? ROUTE_STRATEGY_TYPE_DECISION
    : ROUTE_STRATEGY_TYPE_PRIORITY
  const rawAttempts = (form.max_attempts === undefined || form.max_attempts === null || form.max_attempts === '')
    ? 3
    : Number(form.max_attempts)
  const maxAttempts = rawAttempts === 0 ? 3 : rawAttempts
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > ROUTE_STRATEGY_MAX_ATTEMPTS_MAX) {
    return { error: 'strategy_max_attempts_invalid' }
  }
  const requestTimeout = Number(form.request_timeout_seconds || 0)
  if (!Number.isFinite(requestTimeout) || requestTimeout < 0 || requestTimeout > ROUTE_STRATEGY_MAX_REQUEST_TIMEOUT) {
    return { error: 'strategy_request_timeout_invalid' }
  }
  if (type === ROUTE_STRATEGY_TYPE_PRIORITY) {
    return {
      strategy: {
        version: 1,
        type: ROUTE_STRATEGY_TYPE_PRIORITY,
        max_attempts: maxAttempts,
        request_timeout_seconds: Math.floor(requestTimeout),
      },
    }
  }
  const modelId = String(form.model_id || '').trim()
  if (!modelId) return { error: 'strategy_decision_model_required' }
  const rawTimeout = (form.timeout_seconds === undefined || form.timeout_seconds === null || form.timeout_seconds === '')
    ? 3
    : Number(form.timeout_seconds)
  const timeout = rawTimeout === 0 ? 3 : rawTimeout
  if (!Number.isFinite(timeout) || timeout < ROUTE_STRATEGY_MIN_DECISION_TIMEOUT || timeout > ROUTE_STRATEGY_MAX_DECISION_TIMEOUT) {
    return { error: 'strategy_decision_timeout_invalid' }
  }
  const preference = ['balanced', 'capability', 'cost'].includes(form.preference) ? form.preference : 'balanced'
  const onError = form.on_error === 'fail' ? 'fail' : 'priority'
  return {
    strategy: {
      version: 1,
      type: ROUTE_STRATEGY_TYPE_DECISION,
      model_id: modelId,
      preference,
      timeout_seconds: Math.floor(timeout),
      on_error: onError,
      max_attempts: maxAttempts,
      request_timeout_seconds: Math.floor(requestTimeout),
    },
  }
}

export function targetModelIdsFromRouting (routing = {}) {
  return (routing.routing_models || routing.models || [])
    .map(item => item?.ai_model_id || '')
    .filter(Boolean)
}

export function buildPreviewPayload (form = {}) {
  const payload = {}
  if (form.endpoint) payload.endpoint = form.endpoint
  return payload
}

export function buildRouteTestPayload (form = {}) {
  const payload = {}
  if (String(form.prompt || '').trim()) payload.prompt = String(form.prompt).trim()
  const maxTokens = Number(form.max_tokens)
  if (Number.isFinite(maxTokens) && maxTokens > 0) payload.max_tokens = Math.floor(maxTokens)
  return payload
}
