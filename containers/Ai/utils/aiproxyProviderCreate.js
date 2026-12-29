import { validateProviderProxyUrl } from './aiproxyProviderProxy'
import {
  CUSTOM_PROVIDER_KEY,
  PROVIDER_TYPE_BUILTIN,
  PROVIDER_TYPE_CUSTOM,
  isCustomProviderKey,
} from './aiproxyProviderTypes'
import { supportsAutoDualAPI, supportsDualAPIMode } from './aiproxyProviderApiMode'
import { effectiveProviderBaseURL, getDefaultPublicBaseURL, shouldShowBuiltinBaseURL } from './aiproxyProviderDefaults'
import {
  MOONSHOT_REGION_CN,
  getMoonshotBaseURL,
  inferMoonshotRegion,
  isMoonshotProviderKey,
} from './aiproxyMoonshotRegion'

const DEFAULT_CREDENTIAL_NAME_SUFFIX = '-key'
const MAX_DEFAULT_CREDENTIAL_NAME_LENGTH = 120

function trim (value) {
  return String(value == null ? '' : value).trim()
}

export function defaultProviderCredentialName (providerName) {
  const name = trim(providerName)
  if (!name) return ''
  const maxBaseLength = MAX_DEFAULT_CREDENTIAL_NAME_LENGTH - DEFAULT_CREDENTIAL_NAME_SUFFIX.length
  const base = name.length > maxBaseLength ? name.slice(0, maxBaseLength) : name
  return `${base}${DEFAULT_CREDENTIAL_NAME_SUFFIX}`
}

function normalizeStringList (values) {
  const seen = new Set()
  const out = []
  for (const raw of Array.isArray(values) ? values : []) {
    const value = trim(raw)
    if (!value) continue
    const key = value.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(value)
  }
  return out
}

export function defaultProviderConnectionForm () {
  return {
    provider_type: PROVIDER_TYPE_BUILTIN,
    generate_name: '',
    name: '',
    provider_key: '',
    api_mode: 'openai',
    base_url: '',
    openai_base_url: '',
    anthropic_base_url: '',
    gemini_base_url: '',
    proxy_url: '',
    moonshot_region: MOONSHOT_REGION_CN,
  }
}

export function providerConnectionFormFromData (data = {}) {
  const providerKey = data.provider_key || ''
  const config = data.config || {}
  let baseURL = config.base_url || ''
  if (supportsAutoDualAPI(providerKey)) {
    baseURL = effectiveProviderBaseURL(providerKey, 'openai', baseURL)
  }
  const moonshotRegion = isMoonshotProviderKey(providerKey)
    ? inferMoonshotRegion(baseURL)
    : MOONSHOT_REGION_CN
  const isCustom = isCustomProviderKey(providerKey)
  const legacyMode = String(config.api_mode || 'openai').trim().toLowerCase()
  return {
    provider_type: isCustom ? PROVIDER_TYPE_CUSTOM : PROVIDER_TYPE_BUILTIN,
    generate_name: '',
    name: data.name || '',
    provider_key: providerKey,
    api_mode: supportsAutoDualAPI(providerKey)
      ? 'openai'
      : (config.api_mode || 'openai'),
    base_url: isMoonshotProviderKey(providerKey)
      ? (baseURL || getMoonshotBaseURL(moonshotRegion))
      : baseURL,
    openai_base_url: isCustom
      ? (config.openai_base_url || (legacyMode === 'openai' ? config.base_url || '' : ''))
      : '',
    anthropic_base_url: isCustom
      ? (config.anthropic_base_url || (legacyMode === 'anthropic' ? config.base_url || '' : ''))
      : '',
    gemini_base_url: isCustom
      ? (config.gemini_base_url || (legacyMode === 'gemini' ? config.base_url || '' : ''))
      : '',
    proxy_url: config.proxy_url || '',
    moonshot_region: moonshotRegion,
  }
}

export function defaultProviderCreateForm () {
  return {
    ...defaultProviderConnectionForm(),
    key_name: '',
    secret: '',
  }
}

export function isBuiltinProviderForm (form = {}) {
  return form.provider_type !== PROVIDER_TYPE_CUSTOM
}

export function effectiveProviderKey (form = {}) {
  return isBuiltinProviderForm(form) ? trim(form.provider_key) : CUSTOM_PROVIDER_KEY
}

export function showBuiltinProviderConfig (form = {}) {
  return isBuiltinProviderForm(form) && Boolean(trim(form.provider_key))
}

export function showApiModeForForm (form = {}) {
  return showBuiltinProviderConfig(form) &&
    supportsDualAPIMode(form.provider_key) &&
    !supportsAutoDualAPI(form.provider_key)
}

export function showBaseUrlForForm (form = {}) {
  return showBuiltinProviderConfig(form) && shouldShowBuiltinBaseURL(form.provider_key)
}

export function showMoonshotRegionForForm (form = {}) {
  return showBuiltinProviderConfig(form) && isMoonshotProviderKey(form.provider_key)
}

export function buildProviderConfigFromForm (form = {}) {
  const config = {}
  if (isBuiltinProviderForm(form)) {
    if (showMoonshotRegionForForm(form)) {
      config.base_url = getMoonshotBaseURL(form.moonshot_region)
    } else if (showBaseUrlForForm(form)) {
      const url = trim(form.base_url) || getDefaultPublicBaseURL(form.provider_key)
      if (url) config.base_url = url
    }
    if (showApiModeForForm(form) && form.api_mode) {
      config.api_mode = form.api_mode
    }
  } else {
    const openaiURL = trim(form.openai_base_url)
    const anthropicURL = trim(form.anthropic_base_url)
    const geminiURL = trim(form.gemini_base_url)
    if (openaiURL) config.openai_base_url = openaiURL
    if (anthropicURL) config.anthropic_base_url = anthropicURL
    if (geminiURL) config.gemini_base_url = geminiURL
  }
  if (trim(form.proxy_url)) {
    config.proxy_url = trim(form.proxy_url)
  }
  return config
}

export function hasCustomProtocolBaseURL (form = {}) {
  return Boolean(trim(form.openai_base_url) || trim(form.anthropic_base_url) || trim(form.gemini_base_url))
}

export function buildProviderConnectionPayload (form = {}) {
  const proxyErr = validateProviderProxyUrl(form.proxy_url)
  if (proxyErr) return { error: proxyErr }
  if (isBuiltinProviderForm(form) && !trim(form.provider_key)) {
    return { error: 'aice.aiproxy.provider_key_required' }
  }
  if (!isBuiltinProviderForm(form) && !hasCustomProtocolBaseURL(form)) {
    return { error: 'aice.aiproxy.custom_api_url_required' }
  }
  const config = buildProviderConfigFromForm(form)
  const payload = { provider_key: effectiveProviderKey(form) }
  if (Object.keys(config).length) payload.config = config
  return { payload }
}

export function buildProviderModelsPayload (models = []) {
  const seen = new Set()
  const out = []
  for (const raw of Array.isArray(models) ? models : []) {
    const item = typeof raw === 'string' ? { model_key: raw } : (raw || {})
    const modelKey = trim(item.model_key || item.value)
    if (!modelKey || seen.has(modelKey.toLowerCase())) continue
    seen.add(modelKey.toLowerCase())
    const spec = {
      model_key: modelKey,
      source: trim(item.source) || 'manual',
    }
    if (trim(item.description)) spec.description = trim(item.description)
    if (trim(item.category)) spec.category = trim(item.category)
    const contextWindow = Number(item.context_window)
    if (Number.isFinite(contextWindow) && contextWindow > 0) {
      spec.context_window = Math.floor(contextWindow)
    }
    if (Array.isArray(item.input_modalities) && item.input_modalities.length) {
      spec.input_modalities = normalizeStringList(item.input_modalities)
    }
    out.push(spec)
  }
  return out
}

// Builds the one-shot provider creation payload from the create form.
export function buildProviderCreatePayload (form = {}, { models = [] } = {}) {
  const name = trim(form.generate_name)
  if (!name) return { error: 'aice.aiproxy.provider_name_required' }
  const conn = buildProviderConnectionPayload(form)
  if (conn.error) return conn
  const payload = {
    generate_name: name,
    ...conn.payload,
  }

  const secret = trim(form.secret)
  if (!secret) return { error: 'aice.aiproxy.credential_secret_required' }
  const key = { secret }
  const keyName = trim(form.key_name) || defaultProviderCredentialName(name)
  if (keyName) key.name = keyName
  payload.key = key

  const modelSpecs = buildProviderModelsPayload(models)
  if (!modelSpecs.length) return { error: 'aice.aiproxy.provider_create_models_required' }
  payload.models = modelSpecs
  return { payload }
}
function inferCategory (modelKey = '', description = '') {
  const text = `${modelKey} ${description}`.toLowerCase()
  if (text.includes('embed')) return 'embedding'
  if (text.includes('rerank')) return 'reranker'
  if (text.includes('whisper') || text.includes('transcribe') || text.includes('speech-to-text') || text.includes('speech_to_text')) return 'speech_to_text'
  if (text.includes('text-to-speech') || text.includes('text_to_speech') || text.includes('tts')) return 'text_to_speech'
  if (text.includes('dall-e') || text.includes('imagen') || text.includes('stable-diffusion') || text.includes('text-to-image')) return 'image'
  return 'llm'
}

export function normalizeConnectivityModels (models = [], source = '') {
  const rows = Array.isArray(models) ? models : []
  const normalizedSource = trim(source) || 'manual'
  const seen = new Set()
  const out = []
  rows.forEach(raw => {
    const item = typeof raw === 'string' ? { model_key: raw } : (raw || {})
    const modelKey = trim(item.model_key)
    if (!modelKey || seen.has(modelKey.toLowerCase())) return
    seen.add(modelKey.toLowerCase())
    const description = trim(item.description)
    const category = trim(item.category) || inferCategory(modelKey, description)
    const modalities = Array.isArray(item.input_modalities) && item.input_modalities.length
      ? normalizeStringList(item.input_modalities)
      : ['text']
    out.push({
      model_key: modelKey,
      description,
      category,
      context_window: Number(item.context_window) > 0 ? Number(item.context_window) : 0,
      input_modalities: modalities,
      source: trim(item.source) || normalizedSource,
    })
  })
  return out
}
function availableModelKeySet (models = []) {
  const keys = new Set()
  ;(Array.isArray(models) ? models : []).forEach(raw => {
    const item = typeof raw === 'string' ? { model_key: raw } : (raw || {})
    const key = trim(item.model_key || item.value).toLowerCase()
    if (key) keys.add(key)
  })
  return keys
}

// Preserves previously selected models that still exist after a connectivity (re)test.
export function syncProviderModelSelection (selectedKeys = [], models = []) {
  const available = availableModelKeySet(models)
  const seen = new Set()
  const out = []
  ;(Array.isArray(selectedKeys) ? selectedKeys : []).forEach(raw => {
    const value = trim(raw)
    const lower = value.toLowerCase()
    if (!value || !available.has(lower) || seen.has(lower)) return
    seen.add(lower)
    out.push(value)
  })
  return out
}
