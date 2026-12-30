import { featureMenuHiddenCheck, hasPermission } from '@/utils/auth'

export const AIPROXY_STACK_FEATURE_PATH = Object.freeze({
  routing: 'ai-routing',
  virtualKey: 'ai-virtual-key',
  provider: 'ai-provider',
})

export const AIPROXY_STACK_PERM = Object.freeze({
  routing: { list: 'ai_routings_list', create: 'ai_routings_create' },
  virtualKey: { list: 'ai_virtual_keys_list', create: 'ai_virtual_keys_create' },
  provider: { list: 'ai_providers_list', create: 'ai_providers_create' },
})

export function aiproxyFeatureVisible (kind) {
  const path = AIPROXY_STACK_FEATURE_PATH[kind]
  if (!path) return false
  return !featureMenuHiddenCheck({ path })
}

export function aiproxyListAllowed (kind) {
  const key = AIPROXY_STACK_PERM[kind]?.list
  if (!key) return false
  if (!aiproxyFeatureVisible(kind)) return false
  return hasPermission({ key })
}

export function aiproxyCreateAllowed (kind) {
  const key = AIPROXY_STACK_PERM[kind]?.create
  if (!key) return false
  if (!aiproxyFeatureVisible(kind)) return false
  return hasPermission({ key })
}

/**
 * @returns {{ featureOk: boolean, listOk: boolean, createOk: boolean, listTooltipKey: string, createTooltipKey: string }}
 */
export function getAiproxyStackAccessMeta (kind) {
  const featureOk = aiproxyFeatureVisible(kind)
  const listOk = featureOk && aiproxyListAllowed(kind)
  const createOk = aiproxyCreateAllowed(kind)
  let listTooltipKey = ''
  let createTooltipKey = ''
  if (!featureOk) {
    listTooltipKey = 'ai.mcp.aiproxy_no_list_feature'
    createTooltipKey = 'ai.mcp.aiproxy_no_create'
  } else if (!listOk) {
    listTooltipKey = 'ai.mcp.aiproxy_no_list_permission'
  }
  if (featureOk && !createOk) {
    createTooltipKey = 'ai.mcp.aiproxy_no_create'
  } else if (!featureOk) {
    createTooltipKey = 'ai.mcp.aiproxy_no_create'
  }
  return {
    featureOk,
    listOk,
    createOk,
    listTooltipKey,
    createTooltipKey,
  }
}
