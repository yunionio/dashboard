// Project-scoped aiproxy resources use the current dashboard scope (project/domain/system).
export function getAiproxyResourceScope (resource, vm) {
  return vm.$store.getters.scope
}

export function getAiproxySelectParams (vm, resource, extra = {}) {
  return {
    scope: getAiproxyResourceScope(resource, vm),
    ...extra,
  }
}

export function getAiproxyResourceProjectId (obj) {
  if (!obj || typeof obj !== 'object') return ''
  return obj.tenant_id || obj.project_id || ''
}

export function getAiproxyCurrentProjectId (vm) {
  return String(
    vm?.$store?.getters?.userInfo?.projectId ||
    vm?.$store?.state?.auth?.tenant ||
    '',
  ).trim()
}

export function getAiproxyProjectScopedParams (vm, resource, extra = {}, projectId = '') {
  const params = getAiproxySelectParams(vm, resource, extra)
  const pid = String(projectId || getAiproxyCurrentProjectId(vm) || '').trim()
  if (pid) {
    params.project_ids = [pid]
  }
  return params
}

export function getAiproxyVirtualKeySelectParams (vm, extra = {}, owner) {
  const projectId = getAiproxyResourceProjectId(owner)
  if (!projectId) {
    return getAiproxySelectParams(vm, 'ai_virtual_keys', extra)
  }
  return getAiproxyProjectScopedParams(vm, 'ai_virtual_keys', extra, projectId)
}
