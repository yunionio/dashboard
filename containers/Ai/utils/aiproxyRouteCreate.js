import { Manager } from '@/utils/manager'
import {
  getAiproxyCurrentProjectId,
  getAiproxyProjectScopedParams,
  getAiproxyResourceProjectId,
} from '@Ai/constants/aiproxyResources'
import { normalizeAiModelCategory, resolveModelCategoryFromList } from '@Ai/constants/aiModelCategory'
import {
  buildStrategyFormPayload,
  defaultStrategyForm,
  ROUTE_STRATEGY_MAX_TARGETS,
  strategyTargetError,
  validateRoutingTargets,
} from './aiproxyRoutingStrategy'
import {
  PROVIDER_KIND_DEPLOYMENT,
  PROVIDER_KIND_PUBLIC,
  fetchAiProviderMetaMap,
  inferProviderKind,
} from './aiProviderKind'

export const ROUTE_TARGET_SOURCE = {
  ALL: 'all',
  PUBLIC: PROVIDER_KIND_PUBLIC,
  DEPLOYMENT: PROVIDER_KIND_DEPLOYMENT,
}

export const ROUTE_MODEL_REASON = {
  MODEL_DISABLED: 'model_disabled',
  PROVIDER_DISABLED: 'provider_disabled',
  PROVIDER_MISSING: 'provider_missing',
  NO_USABLE_CREDENTIAL: 'no_usable_credential',
}

export function routeModelReasonLabelKey (reason) {
  if (!reason) return ''
  return `aice.aiproxy.route_model_reason.${reason}`
}

export function getRouteModelAvailability (model = {}, provider = null) {
  if (model.enabled === false) return { available: false, reason: ROUTE_MODEL_REASON.MODEL_DISABLED }
  if (model.ai_provider_missing === true) return { available: false, reason: ROUTE_MODEL_REASON.PROVIDER_MISSING }
  const providerEnabled = model.provider_enabled != null
    ? Boolean(model.provider_enabled)
    : (provider ? provider.enabled !== false : true)
  if (!providerEnabled) return { available: false, reason: ROUTE_MODEL_REASON.PROVIDER_DISABLED }
  const hasCredential = model.provider_has_usable_credential != null
    ? Boolean(model.provider_has_usable_credential)
    : (provider ? Number(provider.usable_key_count || 0) > 0 : true)
  if (!hasCredential) return { available: false, reason: ROUTE_MODEL_REASON.NO_USABLE_CREDENTIAL }
  return { available: true, reason: '' }
}

export function normalizeRouteModels (rows = [], providerMetaMap = {}) {
  return (Array.isArray(rows) ? rows : []).filter(Boolean).map(row => {
    const availability = getRouteModelAvailability(row)
    const modalities = Array.isArray(row.input_modalities) && row.input_modalities.length
      ? row.input_modalities
      : (Array.isArray(row.config?.input_modalities) ? row.config.input_modalities : [])
    const category = normalizeAiModelCategory(row.config?.category || row.category) ||
      resolveModelCategoryFromList([row.category]) || ''
    const providerMeta = providerMetaMap?.[row.ai_provider_id] || providerMetaMap?.[row.providerId] || {}
    const providerMissing = row.ai_provider_missing === true
    const providerKind = providerMissing ? PROVIDER_KIND_PUBLIC : inferProviderKind(providerMeta)
    const providerName = providerMissing
      ? ''
      : (providerKind === PROVIDER_KIND_DEPLOYMENT
        ? (providerMeta.llm_deployment_name || row.ai_provider_name || providerMeta.name || row.ai_provider_id || '')
        : (row.ai_provider_name || providerMeta.name || row.ai_provider_id || ''))
    return {
      ...row,
      id: row.id || '',
      name: row.name || row.model_key || row.id || '',
      model_key: row.model_key || row.name || row.id || '',
      providerId: row.ai_provider_id || '',
      providerKey: providerMissing ? '' : (providerMeta.provider_key || row.ai_provider_key || row.provider_key || ''),
      providerName,
      providerKind,
      providerMissing,
      category,
      context_window: Number(row.context_window) > 0 ? Number(row.context_window) : 0,
      input_modalities: modalities,
      available: availability.available,
      unavailableReason: availability.reason,
    }
  }).filter(row => row.id)
}

export function filterRouteModelsByProject (rows = [], projectId = '') {
  const pid = String(projectId || '').trim()
  const list = Array.isArray(rows) ? rows : []
  if (!pid) return []
  return list.filter(row => {
    const rowProjectId = getAiproxyResourceProjectId(row)
    return !rowProjectId || rowProjectId === pid
  })
}

export async function fetchRouteModels (vm, projectId = '') {
  const targetProjectId = String(projectId || getAiproxyCurrentProjectId(vm) || '').trim()
  if (!targetProjectId) return []
  const manager = new Manager('ai_models')
  const res = await manager.list({
    params: getAiproxyProjectScopedParams(vm, 'ai_models', {
      details: true,
      limit: 500,
    }, targetProjectId),
  })
  const body = (res && res.data) || {}
  const rows = filterRouteModelsByProject(
    Array.isArray(body) ? body : (body.data || body.ai_models || []),
    targetProjectId,
  )
  const providerIds = [...new Set(rows.map(row => row?.ai_provider_id).filter(Boolean))]
  const providerMetaMap = providerIds.length
    ? await fetchAiProviderMetaMap(providerIds, { vm, projectId: targetProjectId })
    : {}
  return normalizeRouteModels(rows, providerMetaMap)
}

export function groupRouteModelsByProvider (models = [], query = '') {
  const q = String(query || '').trim().toLowerCase()
  const groups = []
  const byProvider = new Map()
  ;(models || []).forEach(model => {
    if (q) {
      const haystack = [model.model_key, model.name, model.providerName, model.providerId, model.category]
        .map(v => String(v || '').toLowerCase())
        .join(' ')
      if (!haystack.includes(q)) return
    }
    const providerId = model.providerId || '__unknown__'
    let group = byProvider.get(providerId)
    if (!group) {
      group = {
        providerId,
        providerName: model.providerName || providerId,
        models: [],
      }
      byProvider.set(providerId, group)
      groups.push(group)
    }
    group.models.push(model)
  })
  return groups
}

export function parsePresetModelIds (raw) {
  if (Array.isArray(raw)) return raw.flatMap(item => String(item || '').split(',')).map(v => v.trim()).filter(Boolean)
  return String(raw || '').split(',').map(v => v.trim()).filter(Boolean)
}

export function mergeRouteTargets (existingTargets = [], selectedModelIds = [], defaults = {}) {
  const selected = []
  const seen = new Set()
  ;(selectedModelIds || []).forEach(id => {
    const value = String(id || '').trim()
    if (!value || seen.has(value)) return
    seen.add(value)
    selected.push(value)
  })
  const existingById = new Map()
  ;(existingTargets || []).forEach((item, index) => {
    const id = String(item?.ai_model_id || '').trim()
    if (!id) return
    if (!existingById.has(id)) existingById.set(id, { ...item, _key: item._key || `target-${id}-${index}` })
  })
  return selected.map((id, index) => {
    if (existingById.has(id)) return existingById.get(id)
    return {
      _key: `target-${id}-${index}`,
      ai_model_id: id,
      priority: defaults.priority == null ? 100 : defaults.priority,
      weight: defaults.weight == null ? 1 : defaults.weight,
    }
  })
}

function formatRouteTargetWeightShare (weight, totalWeight) {
  const total = Number(totalWeight)
  if (!Number.isFinite(total) || total <= 0) return '0%'
  const w = Number(weight)
  const safe = Number.isFinite(w) && w > 0 ? w : 1
  const pct = Math.round((safe / total) * 1000) / 10
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`
}

/**
 * 按优先级分组展示路由目标顺序：跨级用 →；同级多模型用名（权重%）；仅一个优先级档时不加【】。
 */
export function formatRouteTargetsOrderSummary (targets = [], resolveModelName = id => id || '-') {
  const rows = (Array.isArray(targets) ? targets : [])
    .filter(item => item && String(item.ai_model_id || '').trim())
  if (!rows.length) return '-'

  const sorted = rows.slice().sort((a, b) => {
    const pa = Number(a.priority)
    const pb = Number(b.priority)
    const na = Number.isFinite(pa) ? pa : 0
    const nb = Number.isFinite(pb) ? pb : 0
    return na - nb
  })

  const groups = []
  sorted.forEach(item => {
    const priority = Number.isFinite(Number(item.priority)) ? Number(item.priority) : 0
    const last = groups[groups.length - 1]
    if (!last || last.priority !== priority) {
      groups.push({ priority, items: [item] })
    } else {
      last.items.push(item)
    }
  })

  const singleTier = groups.length === 1
  const segments = groups.map(({ items }) => {
    if (items.length === 1) {
      return resolveModelName(items[0])
    }
    const totalWeight = items.reduce((sum, it) => {
      const w = Number(it.weight)
      return sum + (Number.isFinite(w) && w > 0 ? w : 1)
    }, 0)
    const parts = items.map(it => {
      const name = resolveModelName(it)
      const w = Number(it.weight)
      const safeWeight = Number.isFinite(w) && w > 0 ? w : 1
      return `${name}（${formatRouteTargetWeightShare(safeWeight, totalWeight)}）`
    })
    const joined = parts.join('，')
    return singleTier ? joined : `【${joined}】`
  })

  return segments.join(' → ')
}

export function buildRouteTargetsPayload (targets = []) {
  return (targets || [])
    .filter(item => item && String(item.ai_model_id || '').trim())
    .map(item => {
      const priority = Number(item.priority)
      const weight = Number(item.weight)
      return {
        ai_model_id: String(item.ai_model_id).trim(),
        priority: Number.isInteger(priority) ? priority : 0,
        weight,
      }
    })
}

export function validateRouteTargetsForm (targets = [], maxTargets = ROUTE_STRATEGY_MAX_TARGETS) {
  const rows = Array.isArray(targets) ? targets : []
  for (const row of rows) {
    if (!row) continue
    const providerId = String(row._provider_id || row.ai_provider_id || '').trim()
    const modelId = String(row.ai_model_id || '').trim()
    if (providerId && !modelId) return 'route_target_model_required'
  }
  const models = buildRouteTargetsPayload(rows)
  for (const item of models) {
    if (!Number.isInteger(item.weight) || item.weight < 1 || item.weight > 100) {
      return 'routing_binding_weight_invalid'
    }
  }
  return validateRoutingTargets(models, maxTargets)
}

export function buildRouteCreatePayload (form = {}, targets = [], strategyForm = defaultStrategyForm()) {
  const name = String(form.generate_name || '').trim()
  if (!name) return { error: 'resource_name_required' }
  const modelKey = String(form.model_key || '').trim()
  if (!modelKey) return { error: 'routing_model_key_required' }
  const models = buildRouteTargetsPayload(targets)
  const targetErr = validateRouteTargetsForm(targets)
  if (targetErr) return { error: targetErr }
  const built = buildStrategyFormPayload(strategyForm)
  if (built.error) return { error: built.error }
  const conflict = strategyTargetError(strategyForm, models.map(item => item.ai_model_id))
  if (conflict) return { error: conflict }
  return {
    payload: {
      generate_name: name,
      model_key: modelKey,
      models,
      strategy: built.strategy,
    },
  }
}
