import {
  buildRouteCreatePayload,
  buildRouteTargetsPayload,
  formatRouteTargetsOrderSummary,
  getRouteModelAvailability,
  groupRouteModelsByProvider,
  mergeRouteTargets,
  normalizeRouteModels,
  parsePresetModelIds,
  filterRouteModelsByProject,
  fetchRouteModels,
  validateRouteTargetsForm,
} from '../aiproxyRouteCreate'

const mockList = jest.fn()
jest.mock('@/utils/manager', () => ({
  Manager: jest.fn().mockImplementation(() => ({ list: (...args) => mockList(...args) })),
}), { virtual: true })
jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxyCurrentProjectId: () => 'proj-current',
  getAiproxyProjectScopedParams: (vm, resource, extra = {}, projectId = '') => ({
    ...extra,
    project_ids: [projectId || 'proj-current'],
  }),
  getAiproxyResourceProjectId: obj => (obj && (obj.tenant_id || obj.project_id)) || '',
}), { virtual: true })
jest.mock('@Ai/constants/aiModelCategory', () => ({
  normalizeAiModelCategory: value => String(value || '').trim().toLowerCase(),
  resolveModelCategoryFromList: list => (Array.isArray(list) ? list : []).find(Boolean) || '',
}), { virtual: true })
jest.mock('../aiProviderKind', () => ({
  PROVIDER_KIND_PUBLIC: 'public',
  PROVIDER_KIND_DEPLOYMENT: 'deployment',
  inferProviderKind: provider => (provider && provider.llm_deployment_id ? 'deployment' : 'public'),
  fetchAiProviderMetaMap: jest.fn().mockResolvedValue({}),
}))

describe('aiproxyRouteCreate', () => {
  it('marks model availability with reasons', () => {
    expect(getRouteModelAvailability({ enabled: false })).toEqual({ available: false, reason: 'model_disabled' })
    expect(getRouteModelAvailability({ enabled: true, ai_provider_missing: true })).toEqual({ available: false, reason: 'provider_missing' })
    expect(getRouteModelAvailability({ enabled: true, provider_enabled: false, provider_has_usable_credential: true })).toEqual({ available: false, reason: 'provider_disabled' })
    expect(getRouteModelAvailability({ enabled: true, provider_enabled: true, provider_has_usable_credential: false })).toEqual({ available: false, reason: 'no_usable_credential' })
    expect(getRouteModelAvailability({ enabled: true, provider_enabled: true, provider_has_usable_credential: true })).toEqual({ available: true, reason: '' })
  })

  it('hides provider-missing models from valid target labels', () => {
    const models = normalizeRouteModels([
      {
        id: 'm-orphan',
        model_key: 'orphan-model',
        ai_provider_id: '70ea855c-12bc-4b60-8a9c-7f09ebfe8a84',
        ai_provider_missing: true,
        enabled: true,
      },
    ])
    expect(models).toHaveLength(1)
    expect(models[0].providerMissing).toBe(true)
    expect(models[0].providerName).toBe('')
    expect(models[0].available).toBe(false)
    expect(models[0].unavailableReason).toBe('provider_missing')
  })

  it('normalizes and groups models by provider with search', () => {
    const models = normalizeRouteModels([
      { id: 'm1', model_key: 'gpt-4o', ai_provider_id: 'p1', ai_provider_name: 'OpenAI', enabled: true, provider_enabled: true, provider_has_usable_credential: true, config: { category: 'llm' } },
      { id: 'm2', model_key: 'deepseek-chat', ai_provider_id: 'p2', ai_provider_name: 'DeepSeek', enabled: true, provider_enabled: true, provider_has_usable_credential: false },
    ])
    expect(models).toHaveLength(2)
    expect(models[0].available).toBe(true)
    expect(models[1].unavailableReason).toBe('no_usable_credential')
    const groups = groupRouteModelsByProvider(models)
    expect(groups.map(g => g.providerId)).toEqual(['p1', 'p2'])
    expect(groupRouteModelsByProvider(models, 'deepseek').map(g => g.providerId)).toEqual(['p2'])
  })

  it('classifies provider and internal deployment sources from provider meta', () => {
    const models = normalizeRouteModels([
      { id: 'm1', model_key: 'gpt-4o', ai_provider_id: 'p1', ai_provider_name: 'OpenAI', enabled: true, provider_enabled: true, provider_has_usable_credential: true },
      { id: 'm2', model_key: 'qwen', ai_provider_id: 'p2', ai_provider_name: 'fallback-name', enabled: true, provider_enabled: true, provider_has_usable_credential: true },
    ], {
      p1: { id: 'p1', name: 'OpenAI', provider_key: 'openai', llm_deployment_id: '' },
      p2: { id: 'p2', name: 'deployment-provider', provider_key: 'vllm', llm_deployment_id: 'dep-1', llm_deployment_name: 'My Deployment' },
    })
    expect(models[0].providerKind).toBe('public')
    expect(models[0].providerName).toBe('OpenAI')
    expect(models[0].providerKey).toBe('openai')
    expect(models[1].providerKind).toBe('deployment')
    expect(models[1].providerName).toBe('My Deployment')
    expect(models[1].providerKey).toBe('vllm')
  })

  it('merges selected model ids into targets preserving existing priority/weight', () => {
    const existing = [{ _key: 'k1', ai_model_id: 'm1', priority: 10, weight: 80 }]
    const targets = mergeRouteTargets(existing, ['m1', 'm2', 'm1'])
    expect(targets).toEqual([
      { _key: 'k1', ai_model_id: 'm1', priority: 10, weight: 80 },
      expect.objectContaining({ ai_model_id: 'm2', priority: 100, weight: 1 }),
    ])
    expect(mergeRouteTargets(targets, ['m2']).map(t => t.ai_model_id)).toEqual(['m2'])
  })

  it('filters route models by project and scopes list requests', async () => {
    const rows = filterRouteModelsByProject([
      { id: 'm1', tenant_id: 'proj-a' },
      { id: 'm2', tenant_id: 'proj-b' },
      { id: 'm3' },
    ], 'proj-a')
    expect(rows.map(row => row.id)).toEqual(['m1', 'm3'])

    mockList.mockReset()
    mockList.mockResolvedValue({
      data: {
        data: [
          { id: 'm1', model_key: 'gpt-4o', ai_provider_id: 'p1', tenant_id: 'proj-a', enabled: true },
          { id: 'm2', model_key: 'other', ai_provider_id: 'p2', tenant_id: 'proj-b', enabled: true },
        ],
      },
    })
    const models = await fetchRouteModels({ $store: { getters: {} } }, 'proj-a')
    expect(mockList).toHaveBeenCalledWith({
      params: expect.objectContaining({ project_ids: ['proj-a'] }),
    })
    expect(models.map(model => model.id)).toEqual(['m1'])
  })

  it('formats route target order summary by priority tier and weight share', () => {
    const name = item => item.name || item.ai_model_id
    expect(formatRouteTargetsOrderSummary([], name)).toBe('-')
    expect(formatRouteTargetsOrderSummary([
      { ai_model_id: 'm1', name: 'gpt-4o', priority: 100, weight: 1 },
    ], name)).toBe('gpt-4o')
    expect(formatRouteTargetsOrderSummary([
      { ai_model_id: 'm1', name: 'fast', priority: 10, weight: 1 },
      { ai_model_id: 'm2', name: 'slow', priority: 20, weight: 1 },
    ], name)).toBe('fast → slow')
    expect(formatRouteTargetsOrderSummary([
      { ai_model_id: 'm1', name: 'a', priority: 10, weight: 3 },
      { ai_model_id: 'm2', name: 'b', priority: 10, weight: 1 },
    ], name)).toBe('a（75%），b（25%）')
    expect(formatRouteTargetsOrderSummary([
      { ai_model_id: 'm1', name: 'a', priority: 10, weight: 1 },
      { ai_model_id: 'm2', name: 'b', priority: 10, weight: 1 },
      { ai_model_id: 'm3', name: 'c', priority: 20, weight: 5 },
    ], name)).toBe('【a（50%），b（50%）】 → c')
  })

  it('parses preset ids and builds route create payload', () => {
    expect(parsePresetModelIds('m1,m2')).toEqual(['m1', 'm2'])
    expect(parsePresetModelIds(['m1', 'm2,m3'])).toEqual(['m1', 'm2', 'm3'])
    const targets = [{ ai_model_id: 'm1', priority: 10, weight: 80 }]
    expect(buildRouteTargetsPayload(targets)).toEqual([{ ai_model_id: 'm1', priority: 10, weight: 80 }])
    expect(validateRouteTargetsForm([{ ai_model_id: 'm1', priority: 10, weight: 0 }])).toBe('routing_binding_weight_invalid')
    expect(validateRouteTargetsForm([{ _provider_id: 'p1', ai_model_id: '', priority: 100, weight: 1 }])).toBe('route_target_model_required')
    const { payload } = buildRouteCreatePayload(
      { generate_name: 'route-a', model_key: 'route-a' },
      targets,
      { type: 'priority', max_attempts: 3, request_timeout_seconds: 0 },
    )
    expect(payload.generate_name).toBe('route-a')
    expect(payload.model_key).toBe('route-a')
    expect(payload.models).toEqual([{ ai_model_id: 'm1', priority: 10, weight: 80 }])
    expect(payload.strategy.type).toBe('priority')
    expect(buildRouteCreatePayload({ generate_name: 'r', model_key: 'r' }, []).error).toBe('models_required')
  })
})
