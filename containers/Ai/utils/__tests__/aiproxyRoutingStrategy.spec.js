import {
  buildPreviewPayload,
  buildRouteTestPayload,
  buildStrategyFormPayload,
  defaultStrategyForm,
  strategyFormFromData,
  strategyTargetError,
  targetModelIdsFromRouting,
  validateRoutingTargets,
} from '../aiproxyRoutingStrategy'

describe('aiproxyRoutingStrategy', () => {
  it('maps stored strategy only', () => {
    expect(strategyFormFromData({})).toEqual(defaultStrategyForm())
    const stored = strategyFormFromData({
      strategy: { type: 'decision', model_id: 'm1', preference: 'cost', timeout_seconds: 5, on_error: 'fail', max_attempts: 4, request_timeout_seconds: 30 },
    })
    expect(stored.type).toBe('decision')
    expect(stored.model_id).toBe('m1')
    expect(stored.preference).toBe('cost')
    expect(stored.on_error).toBe('fail')
    expect(stored.max_attempts).toBe(4)
    const legacy = strategyFormFromData({ router_enabled: true, router_ai_model_id: 'm2' })
    expect(legacy).toEqual(defaultStrategyForm())
  })

  it('builds priority and decision strategy payloads with validation', () => {
    const priority = buildStrategyFormPayload({ type: 'priority', max_attempts: 2, request_timeout_seconds: 10 })
    expect(priority.strategy).toEqual({
      version: 1,
      type: 'priority',
      max_attempts: 2,
      request_timeout_seconds: 10,
    })
    const decision = buildStrategyFormPayload({
      type: 'decision',
      model_id: 'm1',
      preference: 'capability',
      timeout_seconds: 5,
      on_error: 'fail',
      max_attempts: 3,
      request_timeout_seconds: 0,
    })
    expect(decision.strategy.type).toBe('decision')
    expect(decision.strategy.model_id).toBe('m1')
    expect(decision.strategy.on_error).toBe('fail')
    expect(buildStrategyFormPayload({ type: 'decision', model_id: '' }).error).toBe('strategy_decision_model_required')
    expect(buildStrategyFormPayload({ type: 'priority', max_attempts: 9 }).error).toBe('strategy_max_attempts_invalid')
    expect(buildStrategyFormPayload({ type: 'decision', model_id: 'm1', timeout_seconds: 31 }).error).toBe('strategy_decision_timeout_invalid')
    expect(buildStrategyFormPayload({ type: 'priority', request_timeout_seconds: 3601 }).error).toBe('strategy_request_timeout_invalid')
  })

  it('validates targets and decision model conflict', () => {
    expect(validateRoutingTargets([])).toBe('models_required')
    expect(validateRoutingTargets([{ ai_model_id: 'a' }, { ai_model_id: 'a' }])).toBe('models_duplicate_target')
    const many = Array.from({ length: 33 }, (_, i) => ({ ai_model_id: `m${i}` }))
    expect(validateRoutingTargets(many)).toBe('models_too_many')
    expect(validateRoutingTargets([{ ai_model_id: 'a' }, { ai_model_id: 'b' }])).toBeNull()
    expect(strategyTargetError({ type: 'priority' }, ['m1'])).toBeNull()
    expect(strategyTargetError({ type: 'decision', model_id: 'm1' }, ['m1'])).toBe('strategy_decision_model_conflict')
    expect(strategyTargetError({ type: 'decision', model_id: 'm2' }, ['m1'])).toBeNull()
    expect(targetModelIdsFromRouting({ routing_models: [{ ai_model_id: 'a' }] })).toEqual(['a'])
  })

  it('builds preview and test payloads', () => {
    expect(buildPreviewPayload({ endpoint: 'chat', protocol: 'openai', model: 'x', extra: 1 })).toEqual({
      endpoint: 'chat',
    })
    expect(buildRouteTestPayload({ prompt: ' hello ', max_tokens: 12 })).toEqual({
      prompt: 'hello',
      max_tokens: 12,
    })
    expect(buildRouteTestPayload({ prompt: '   ', max_tokens: 0 })).toEqual({})
  })
})
