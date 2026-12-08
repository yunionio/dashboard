/**
 * PD (prefill/decode) disaggregation helpers for llm_deployment forms.
 */

export const PD_MODE_VLLM_NIXL = 'vllm-nixl'

export const PD_KV_LOAD_POLICIES = Object.freeze({
  FAIL: 'fail',
  RECOMPUTE: 'recompute',
})

export const PD_PLACEMENTS = Object.freeze({
  AUTO: 'auto',
  MANUAL: 'manual',
})

export const PD_ROLES = Object.freeze({
  PREFILL: 'prefill',
  DECODE: 'decode',
  ROUTER: 'router',
})

/** Default form fields for PD section / catalog deploy form. */
export function createDefaultPdForm () {
  return {
    enabled: false,
    mode: PD_MODE_VLLM_NIXL,
    prefill_replicas: 1,
    decode_replicas: 1,
    prefill_tp: null,
    decode_tp: null,
    prefill_pp: null,
    decode_pp: null,
    prefill_units: [],
    decode_units: [],
    router_image_id: '',
    kv_load_failure_policy: PD_KV_LOAD_POLICIES.FAIL,
  }
}

export function blankPdRank () {
  return { host_id: '', device_ids: [] }
}

export function followerCount (pp) {
  const n = Number(pp)
  if (!Number.isFinite(n) || n < 2) return 0
  return Math.floor(n) - 1
}

export function blankPdUnit (pp) {
  const followers = []
  for (let i = 0; i < followerCount(pp); i++) followers.push(blankPdRank())
  return { host_id: '', device_ids: [], followers }
}

function resizeFollowers (unit, count) {
  const followers = (unit?.followers || []).slice(0, count).map(rank => ({
    host_id: rank?.host_id || '',
    device_ids: Array.isArray(rank?.device_ids) ? rank.device_ids.slice() : [],
  }))
  while (followers.length < count) followers.push(blankPdRank())
  return {
    host_id: unit?.host_id || '',
    device_ids: Array.isArray(unit?.device_ids) ? unit.device_ids.slice() : [],
    followers,
  }
}

/** Keep one unit row per replica and one follower per extra pipeline stage. */
export function resizePdUnits (units, replicas, pp) {
  const count = Math.max(1, Number(replicas) || 1)
  const next = (units || []).slice(0, count).map(unit => resizeFollowers(unit, followerCount(pp)))
  while (next.length < count) next.push(blankPdUnit(pp))
  return next
}

export function isPdSupportedBackend (llmType) {
  return String(llmType || '').toLowerCase() === 'vllm'
}

/** Deployment placement switch, with a one-time fallback to legacy pd_config.placement. */
export function deploymentPlacementMode (row) {
  if (row?.placement_mode === 'manual' || row?.placement_mode === 'auto') return row.placement_mode
  if (row?.pd_config?.placement === 'manual') return 'manual'
  return 'auto'
}

export function isPdEnabled (rowOrConfig) {
  if (!rowOrConfig) return false
  const cfg = rowOrConfig.pd_config || rowOrConfig
  return !!(cfg && cfg.enabled)
}

function positiveIntOrUndef (value, min = 1) {
  if (value == null || value === '') return undefined
  const n = Number(value)
  if (!Number.isFinite(n) || n < min) return undefined
  return Math.floor(n)
}

function cleanIds (ids) {
  return (ids || []).map(id => String(id || '').trim()).filter(Boolean)
}

export function blankManualUnit () {
  return { host_id: '', device_ids: [], followers: [] }
}

/** Non-PD manual pins. Distributed units include followers for nnodes-1. */
export function buildManualUnitsPayload (units, options = {}) {
  const followers = options.distributed ? followerCount(options.nnodes) : 0
  const rows = Array.isArray(units) && units.length ? units : [blankManualUnit()]
  return rows.map(unit => buildUnitPayload(unit, followers))
}

function buildUnitPayload (unit, followers) {
  const out = { host_id: String(unit?.host_id || '').trim() }
  const ids = cleanIds(unit?.device_ids)
  if (ids.length) out.device_ids = ids
  if (followers > 0) {
    out.followers = []
    for (let i = 0; i < followers; i++) {
      const rank = (unit?.followers || [])[i] || {}
      const row = { host_id: String(rank.host_id || '').trim() }
      const rankIds = cleanIds(rank.device_ids)
      if (rankIds.length) row.device_ids = rankIds
      out.followers.push(row)
    }
  }
  return out
}

function buildRolePayload (form, role) {
  const spec = {
    replicas: positiveIntOrUndef(form[`${role}_replicas`], 1) || 1,
  }
  const tp = positiveIntOrUndef(form[`${role}_tp`], 1)
  const pp = positiveIntOrUndef(form[`${role}_pp`], 2)
  if (tp) spec.tp = tp
  if (pp) spec.pp = pp
  const manual = form.manual === true || form.placement === PD_PLACEMENTS.MANUAL
  if (manual) {
    const units = resizePdUnits(form[`${role}_units`], spec.replicas, pp)
    spec.units = units.map(unit => buildUnitPayload(unit, followerCount(pp)))
  }
  return spec
}

/**
 * Build API pd_config from form fields. Returns undefined when PD is off.
 */
export function buildPdConfigPayload (form = {}) {
  if (!form.enabled) return undefined
  const payload = {
    enabled: true,
    mode: form.mode || PD_MODE_VLLM_NIXL,
    prefill: buildRolePayload(form, 'prefill'),
    decode: buildRolePayload(form, 'decode'),
    kv_load_failure_policy: form.kv_load_failure_policy || PD_KV_LOAD_POLICIES.FAIL,
  }
  const routerImageId = String(form.router_image_id || '').trim()
  if (routerImageId) payload.router_image_id = routerImageId
  return payload
}

/** Normalize a stored pd_config (or nested deployment row) into form fields. */
export function normalizePdConfig (pdConfig) {
  const defaults = createDefaultPdForm()
  if (!pdConfig || typeof pdConfig !== 'object') return defaults
  return {
    enabled: !!pdConfig.enabled,
    mode: pdConfig.mode || PD_MODE_VLLM_NIXL,
    prefill_replicas: pdConfig.prefill?.replicas > 0 ? pdConfig.prefill.replicas : 1,
    decode_replicas: pdConfig.decode?.replicas > 0 ? pdConfig.decode.replicas : 1,
    prefill_tp: pdConfig.prefill?.tp > 0 ? pdConfig.prefill.tp : null,
    decode_tp: pdConfig.decode?.tp > 0 ? pdConfig.decode.tp : null,
    prefill_pp: rolePipeline(pdConfig.prefill),
    decode_pp: rolePipeline(pdConfig.decode),
    prefill_units: normalizeUnits(pdConfig.prefill),
    decode_units: normalizeUnits(pdConfig.decode),
    router_image_id: String(pdConfig.router_image_id || '').trim(),
    kv_load_failure_policy: pdConfig.kv_load_failure_policy || PD_KV_LOAD_POLICIES.FAIL,
  }
}

function rolePipeline (spec) {
  if (spec?.pp >= 2) return spec.pp
  if (spec?.nnodes >= 2) return spec.nnodes
  return null
}

function normalizeUnits (spec) {
  const pp = rolePipeline(spec)
  const replicas = spec?.replicas > 0 ? spec.replicas : 1
  return resizePdUnits(spec?.units, replicas, pp)
}

export function formatPdRoleParallel (spec, t) {
  const tp = spec?.tp > 0
    ? spec.tp
    : (t ? t('aice.llm_deployment.pd.same_as_sku_gpus') : '-')
  const pp = rolePipeline(spec) || 1
  return `TP ${tp} · PP ${pp}`
}

export function formatPdUnits (spec) {
  const units = spec?.units || []
  if (!units.length) return '-'
  return units.map(unit => {
    const hosts = [unit.host_id].concat((unit.followers || []).map(rank => rank.host_id)).filter(Boolean)
    return hosts.join(' → ') || '-'
  }).join(', ')
}

/** Short list/detail label, e.g. "2P1D · vllm-nixl". */
export function formatPdSummary (pdConfig, t) {
  if (!isPdEnabled(pdConfig)) {
    return t ? t('aice.llm_deployment.pd.none') : '-'
  }
  const cfg = pdConfig.pd_config || pdConfig
  const p = cfg.prefill?.replicas || 1
  const d = cfg.decode?.replicas || 1
  const mode = cfg.mode || PD_MODE_VLLM_NIXL
  return `${p}P${d}D · ${mode}`
}

export function formatPdMembershipStatus (status, t) {
  if (!status || status === 'disabled') {
    return t ? t('aice.llm_deployment.pd.membership.disabled') : '-'
  }
  const key = `aice.llm_deployment.pd.membership.${status}`
  if (t) {
    const label = t(key)
    return label === key ? status : label
  }
  return status
}

export function formatPdRole (role, t) {
  if (!role) return t ? t('aice.llm_deployment.pd.role.none') : '-'
  const key = `aice.llm_deployment.pd.role.${role}`
  if (t) {
    const label = t(key)
    return label === key ? role : label
  }
  return role
}
