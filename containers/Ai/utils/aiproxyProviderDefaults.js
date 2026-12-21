// Keep in sync with onecloud/pkg/apis/aiproxy/provider_defaults.go DefaultPublicBaseURL.
const DEFAULT_PUBLIC_BASE_URLS = {
  openai: 'https://api.openai.com',
  anthropic: 'https://api.anthropic.com',
  deepseek: 'https://api.deepseek.com',
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  groq: 'https://api.groq.com/openai',
  mistral: 'https://api.mistral.ai',
  openrouter: 'https://openrouter.ai/api',
  'opencode-go': 'https://opencode.ai/inference/go/openai',
  huggingface: 'https://router.huggingface.co',
  // aliyun: 'https://dashscope.aliyuncs.com/compatible-mode', // uncommon
  // baidu: 'https://qianfan.baidubce.com/v2', // uncommon
  xiaomi: 'https://api.xiaomimimo.com',
  moonshot: 'https://api.moonshot.cn',
  zhipu: 'https://open.bigmodel.cn/api/paas/v4',
}

/** @param {string} providerKey */
export function hasDefaultPublicBaseURL (providerKey) {
  const key = String(providerKey || '').trim().toLowerCase()
  return Boolean(DEFAULT_PUBLIC_BASE_URLS[key])
}

/** @param {string} providerKey */
export function getDefaultPublicBaseURL (providerKey) {
  const key = String(providerKey || '').trim().toLowerCase()
  return DEFAULT_PUBLIC_BASE_URLS[key] || ''
}

/** Show API URL on builtin provider create when user must set a custom endpoint. */
export function shouldShowBuiltinBaseURL (providerKey) {
  const key = String(providerKey || '').trim().toLowerCase()
  if (!key) return false
  return !hasDefaultPublicBaseURL(key)
}

export function providerProtocolBaseURLs (providerKey, config = {}) {
  const key = String(providerKey || '').trim().toLowerCase()
  if (key !== 'custom') return {}
  const out = {}
  const openai = String(config?.openai_base_url || '').trim()
  const anthropic = String(config?.anthropic_base_url || '').trim()
  const gemini = String(config?.gemini_base_url || '').trim()
  if (openai) out.openai = openai.replace(/\/+$/, '')
  if (anthropic) out.anthropic = anthropic.replace(/\/+$/, '')
  if (gemini) out.gemini = gemini.replace(/\/+$/, '')
  if (!Object.keys(out).length) {
    const legacy = String(config?.base_url || '').trim().replace(/\/+$/, '')
    if (legacy) {
      const mode = String(config?.api_mode || 'openai').trim().toLowerCase()
      out[mode === 'anthropic' || mode === 'gemini' ? mode : 'openai'] = legacy
    }
  }
  return out
}

/**
 * Mirrors SAiProviderConfig.EffectiveBaseURL in Go.
 * Built-in dual providers ignore legacy api_mode and normalize to the OpenAI root.
 * @param {string} providerKey
 * @param {string} [apiMode] kept for call-site compatibility
 * @param {string} [baseURL]
 * @param {object} [config]
 */
export function formatProviderBaseURLs (providerKey, config = {}) {
  const urls = providerProtocolBaseURLs(providerKey, config)
  const entries = [
    ['openai', urls.openai],
    ['anthropic', urls.anthropic],
    ['gemini', urls.gemini],
  ].filter(([, url]) => url)
  if (entries.length) {
    return entries.map(([protocol, url]) => `${protocol}: ${url}`).join(' · ')
  }
  return effectiveProviderBaseURL(providerKey, config?.api_mode, config?.base_url, config)
}

export function effectiveProviderBaseURL (providerKey, apiMode = 'openai', baseURL = '', config = null) {
  const key = String(providerKey || '').trim().toLowerCase()
  if (key === 'custom') {
    const urls = providerProtocolBaseURLs(key, config || { base_url: baseURL, api_mode: apiMode })
    return urls.openai || urls.anthropic || urls.gemini || ''
  }
  let base = String(baseURL || '').trim()
  if (!base) {
    base = getDefaultPublicBaseURL(providerKey)
  }
  if (!base) return ''
  base = base.replace(/\/+$/, '')
  if (key === 'opencode-go') {
    if (base.toLowerCase().endsWith('/anthropic')) {
      return `${base.slice(0, -'/anthropic'.length).replace(/\/+$/, '')}/openai`
    }
    if (base.toLowerCase() === 'https://opencode.ai/inference/go') {
      return `${base}/openai`
    }
    return base
  }
  if (key === 'deepseek' || key === 'moonshot') {
    if (base.toLowerCase().endsWith('/anthropic')) {
      return base.slice(0, -'/anthropic'.length).replace(/\/+$/, '')
    }
    return base
  }
  if (key === 'zhipu') {
    if (base.toLowerCase().endsWith('/api/anthropic')) {
      return `${base.slice(0, -'/api/anthropic'.length).replace(/\/+$/, '')}/api/paas/v4`
    }
    return base
  }
  return base
}
