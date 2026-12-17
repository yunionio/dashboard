export function createDefaultExtendedKvForm () {
  return {
    enabled: false,
    cache_service_id: '',
  }
}

export function isExtendedKvSupportedBackend (llmType) {
  return String(llmType || '').toLowerCase() === 'vllm'
}

/**
 * Build API extended_kv_cache from form fields. Returns undefined when off.
 */
export function buildExtendedKvCachePayload (form = {}) {
  if (!form || !form.enabled) return undefined
  const id = String(form.cache_service_id || '').trim()
  if (!id) return undefined
  return {
    enabled: true,
    mode: 'shared',
    cache_service_id: id,
  }
}

export function normalizeExtendedKvCache (rowOrConfig) {
  const cfg = rowOrConfig?.extended_kv_cache || rowOrConfig || {}
  return {
    enabled: !!cfg.enabled,
    cache_service_id: cfg.cache_service_id || '',
  }
}
