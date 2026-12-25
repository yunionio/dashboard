export function toNumber (value, fallback = 0) {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

export function formatInt (value) {
  return Math.round(toNumber(value)).toLocaleString()
}

export function formatCompact (value) {
  const num = toNumber(value)
  const abs = Math.abs(num)
  if (abs >= 1e9) return (num / 1e9).toFixed(abs >= 1e10 ? 0 : 1).replace(/\.0$/, '') + 'B'
  if (abs >= 1e6) return (num / 1e6).toFixed(abs >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M'
  if (abs >= 1e3) return (num / 1e3).toFixed(abs >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K'
  return formatInt(num)
}

export function formatRate (value, digits = 1) {
  if (value == null || Number.isNaN(Number(value))) return '-'
  const num = Number(value)
  const normalized = num <= 1 ? num * 100 : num
  return `${normalized.toFixed(digits)}%`
}

/** Format a 0..1 share, showing positive tiny shares as "<0.1%" instead of 0.0%. */
export function formatShareRate (value, digits = 1) {
  if (value == null || Number.isNaN(Number(value))) return '-'
  const num = Number(value)
  const threshold = 0.5 / Math.pow(10, digits) / 100 * (num <= 1 ? 1 : 100)
  if (num > 0 && num <= 1 && num < threshold) {
    return `<${(0.5 / Math.pow(10, digits)).toFixed(digits)}%`
  }
  return formatRate(num, digits)
}

export function formatDuration (ms) {
  if (ms == null || Number.isNaN(Number(ms)) || Number(ms) < 0) return '-'
  const value = Number(ms)
  if (value < 1000) return `${value.toFixed(0)}ms`
  if (value < 60000) return `${(value / 1000).toFixed(2)}s`
  return `${(value / 60000).toFixed(2)}min`
}

export function formatExact (value) {
  if (value == null || Number.isNaN(Number(value))) return '-'
  return formatInt(value)
}

export const UNATTRIBUTED_PROVIDER_ID = '__unattributed__'

export function isUnattributedProvider (item) {
  if (!item) return false
  return String(item.provider || '') === UNATTRIBUTED_PROVIDER_ID ||
    String(item.provider_id || '') === UNATTRIBUTED_PROVIDER_ID ||
    String(item.id || '') === UNATTRIBUTED_PROVIDER_ID
}

export function formatProviderText (item, vm, fallbackName = '') {
  if (!item) return fallbackName || '-'
  if (isUnattributedProvider(item)) return vm.$t('aice.aiproxy.usage.provider_unattributed')
  let name = item.provider_name || fallbackName || item.provider || item.provider_id || item.id || '-'
  if (item.provider_deleted) {
    name = `${name} (${vm.$t('aice.aiproxy.usage.provider_deleted')})`
  }
  return name
}
