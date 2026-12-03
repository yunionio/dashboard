import { Manager } from '@/utils/manager'
import { getAiproxyResourceScope } from '@Ai/constants/aiproxyResources'
import { withClaudeCode1MSuffix } from './claudeCodeModelId'

export { withClaudeCode1MSuffix }

export function normalizeBaseUrl (url) {
  const raw = String(url || '').trim()
  if (!raw) return ''
  return raw.replace(/\/+$/, '')
}

/**
 * Rewrite a public aiproxy inference URL to the same-origin apigateway
 * reverse proxy so the browser does not hit an untrusted TLS cert on
 * access_address. Only rewrites paths under /ai/.
 *
 * https://host/ai/openai/v1/chat/completions
 *   -> /api/s/aiproxy/ai/openai/v1/chat/completions
 */
export function rewriteAiproxyUrlForBrowser (url, apiBase = '') {
  const raw = String(url || '').trim()
  if (!raw) return ''
  let parsed
  try {
    parsed = new URL(raw, 'http://localhost')
  } catch (e) {
    return raw
  }
  const pathname = parsed.pathname || ''
  if (!/^\/ai\//i.test(pathname)) {
    return raw
  }
  const base = normalizeBaseUrl(apiBase) || '/api'
  return `${base}/s/aiproxy${pathname}${parsed.search || ''}`
}

export function buildOpenAIBaseUrl (baseUrl) {
  const base = normalizeBaseUrl(baseUrl)
  if (!base) return ''
  if (/\/ai\/openai\/v1$/i.test(base)) {
    return base
  }
  if (/\/openai\/v1$/i.test(base)) {
    return base.replace(/\/openai\/v1$/i, '/ai/openai/v1')
  }
  return `${base}/ai/openai/v1`
}

export function buildChatCompletionsUrl (baseUrl) {
  const openaiBase = buildOpenAIBaseUrl(baseUrl)
  if (!openaiBase) return ''
  return `${openaiBase}/chat/completions`
}

export function buildEmbeddingsUrl (baseUrl) {
  const openaiBase = buildOpenAIBaseUrl(baseUrl)
  if (!openaiBase) return ''
  return `${openaiBase}/embeddings`
}

export function buildRerankUrl (baseUrl) {
  const openaiBase = buildOpenAIBaseUrl(baseUrl)
  if (!openaiBase) return ''
  return `${openaiBase}/rerank`
}

export function buildAudioSpeechUrl (baseUrl) {
  const openaiBase = buildOpenAIBaseUrl(baseUrl)
  if (!openaiBase) return ''
  return `${openaiBase}/audio/speech`
}

export function buildAudioTranscriptionsUrl (baseUrl) {
  const openaiBase = buildOpenAIBaseUrl(baseUrl)
  if (!openaiBase) return ''
  return `${openaiBase}/audio/transcriptions`
}

export function buildImagesGenerationsUrl (baseUrl) {
  const openaiBase = buildOpenAIBaseUrl(baseUrl)
  if (!openaiBase) return ''
  return `${openaiBase}/images/generations`
}

export function buildImagesEditsUrl (baseUrl) {
  const openaiBase = buildOpenAIBaseUrl(baseUrl)
  if (!openaiBase) return ''
  return `${openaiBase}/images/edits`
}

/**
 * Pick the OpenAI-compatible inference path for a model category.
 * Empty / llm / unknown → chat/completions.
 */
export function buildOpenAIEndpointUrl (baseUrl, category) {
  const cat = String(category || '').trim().toLowerCase()
  if (cat === 'embedding') return buildEmbeddingsUrl(baseUrl)
  if (cat === 'reranker') return buildRerankUrl(baseUrl)
  if (cat === 'text_to_speech') return buildAudioSpeechUrl(baseUrl)
  if (cat === 'speech_to_text') return buildAudioTranscriptionsUrl(baseUrl)
  if (cat === 'image') return buildImagesGenerationsUrl(baseUrl)
  return buildChatCompletionsUrl(baseUrl)
}

export function buildModelsUrl (baseUrl) {
  const openaiBase = buildOpenAIBaseUrl(baseUrl)
  if (!openaiBase) return ''
  return `${openaiBase}/models`
}

export function buildAnthropicBaseUrl (baseUrl) {
  const base = normalizeBaseUrl(baseUrl)
  if (!base) return ''
  if (/\/ai\/anthropic$/i.test(base)) {
    return base
  }
  if (/\/anthropic$/i.test(base)) {
    return base.replace(/\/anthropic$/i, '/ai/anthropic')
  }
  return `${base}/ai/anthropic`
}

export function buildAnthropicMessagesUrl (baseUrl) {
  const anthropicBase = buildAnthropicBaseUrl(baseUrl)
  if (!anthropicBase) return ''
  return `${anthropicBase}/v1/messages`
}

function contextWindowForClientModel (modelId, options = []) {
  const id = String(modelId || '').trim()
  if (!id) return 0
  const hit = (options || []).find(o => o && o.id === id)
  const n = Number(hit?.contextWindow)
  return Number.isFinite(n) && n > 0 ? n : 0
}

export function buildClaudeCodeEnvExample ({
  anthropicBaseUrl,
  virtualKey = '<API Key>',
  model = 'your-model',
  opusModel,
  sonnetModel,
  haikuModel,
  subagentModel,
  clientModelOptions = [],
} = {}) {
  const base = anthropicBaseUrl
    ? `${normalizeBaseUrl(anthropicBaseUrl)}/`
    : '<endpoint>/ai/anthropic/'
  const key = virtualKey || '<API Key>'
  const fallback = model || 'your-model'
  const withSuffix = (id) => withClaudeCode1MSuffix(id, {
    contextWindow: contextWindowForClientModel(id, clientModelOptions),
  })
  const m = withSuffix(fallback)
  const opus = withSuffix(opusModel || fallback)
  const sonnet = withSuffix(sonnetModel || fallback)
  const haiku = withSuffix(haikuModel || fallback)
  const subagent = withSuffix(subagentModel || haikuModel || fallback)
  return [
    `export ANTHROPIC_BASE_URL=${base}`,
    `export ANTHROPIC_AUTH_TOKEN=${key}`,
    `export ANTHROPIC_MODEL=${m}`,
    `export ANTHROPIC_DEFAULT_OPUS_MODEL=${opus}`,
    `export ANTHROPIC_DEFAULT_SONNET_MODEL=${sonnet}`,
    `export ANTHROPIC_DEFAULT_HAIKU_MODEL=${haiku}`,
    `export CLAUDE_CODE_SUBAGENT_MODEL=${subagent}`,
    'export ENABLE_TOOL_SEARCH=false',
    'export NODE_TLS_REJECT_UNAUTHORIZED="0"',
  ].join('\n')
}

function pushShellComment (lines, comment) {
  const text = String(comment || '').trim()
  if (text) {
    lines.push(`# ${text}`)
  }
}

export function buildCodexClimcExample ({
  virtualKeyRef = '<virtual-key>',
  model = 'your-model',
  routingRef = '',
  comments = {},
} = {}) {
  const vk = String(virtualKeyRef || '').trim() || '<virtual-key>'
  const m = String(model || '').trim() || 'your-model'
  const routing = String(routingRef || '').trim()
  const lines = []
  pushShellComment(lines, comments.mkdir)
  lines.push('mkdir -p ~/.codex-aiproxy')
  lines.push('')
  pushShellComment(lines, comments.climc)
  lines.push('climc ai-codex-config \\')
  lines.push(`  --virtual-key ${vk} \\`)
  lines.push(`  --model ${m} \\`)
  if (routing) {
    lines.push(`  --routing ${routing} \\`)
  }
  lines.push('  --codex-home ~/.codex-aiproxy')
  lines.push('')
  pushShellComment(lines, comments.launch)
  lines.push('source ~/.codex-aiproxy/aiproxy.env && CODEX_HOME=~/.codex-aiproxy codex --cd "$PWD"')
  return lines.join('\n')
}

export function parseShellScriptLines (script) {
  return String(script || '').split('\n').map(text => ({
    type: /^\s*#/.test(text) ? 'comment' : 'code',
    text,
  }))
}

// Anthropic Messages requires max_tokens (output budget). Do not default to
// 4096: many vLLM deployments use --max-model-len=4096, and max_tokens=4096
// leaves 0 room for the prompt.
export const DEFAULT_ANTHROPIC_MAX_TOKENS = 1024
const ANTHROPIC_CONTEXT_RESERVE = 512

/**
 * Pick a max_tokens that fits in context_window (output + reserve < context).
 * Unknown context falls back to DEFAULT_ANTHROPIC_MAX_TOKENS.
 */
export function resolveAnthropicMaxTokens ({ contextWindow, requested } = {}) {
  const req = Number(requested)
  let want = Number.isFinite(req) && req > 0 ? Math.floor(req) : DEFAULT_ANTHROPIC_MAX_TOKENS
  const ctx = Number(contextWindow)
  if (Number.isFinite(ctx) && ctx > 1) {
    const reserve = Math.min(ANTHROPIC_CONTEXT_RESERVE, Math.max(1, Math.floor(ctx / 4)))
    const room = ctx - reserve
    if (room > 0 && want > room) {
      want = room
    }
  }
  return Math.max(1, want)
}

export function buildAnthropicCurlExample ({
  endpoint,
  model,
  virtualKey = '<API Key>',
  maxTokens,
  contextWindow,
  clientModelOptions = [],
} = {}) {
  const url = endpoint || '<endpoint>/ai/anthropic/v1/messages'
  const m = model || 'your-model'
  const key = virtualKey || '<API Key>'
  const tokens = resolveAnthropicMaxTokens({
    contextWindow: contextWindow || contextWindowForClientModel(m, clientModelOptions),
    requested: maxTokens,
  })
  const body = JSON.stringify({
    model: m,
    max_tokens: tokens,
    stream: true,
    messages: [{ role: 'user', content: 'hello' }],
  })
  return [
    `curl -X POST '${url}' \\`,
    `  -H 'Authorization: Bearer ${key}' \\`,
    '  -H \'Content-Type: application/json\' \\',
    `  -d '${body}'`,
  ].join('\n')
}

/**
 * Attach optional sampling params. Empty maxTokens is omitted for OpenAI;
 * Anthropic always gets a prompt-safe max_tokens via resolveAnthropicMaxTokens.
 */
export function assignChatSamplingParams (body, {
  temperature,
  topP,
  maxTokens,
  contextWindow,
  protocol = 'openai',
} = {}) {
  if (!body || typeof body !== 'object') return body
  if (temperature !== undefined && temperature !== null && temperature !== '') {
    const t = Number(temperature)
    if (Number.isFinite(t)) body.temperature = t
  }
  if (topP !== undefined && topP !== null && topP !== '') {
    const p = Number(topP)
    if (Number.isFinite(p)) body.top_p = p
  }
  if (protocol === 'anthropic') {
    body.max_tokens = resolveAnthropicMaxTokens({ contextWindow, requested: maxTokens })
  } else if (maxTokens !== undefined && maxTokens !== null && maxTokens !== '') {
    const mt = Number(maxTokens)
    if (Number.isFinite(mt) && mt > 0) body.max_tokens = Math.floor(mt)
  }
  return body
}

export function buildAnthropicChatTestRequestConfig ({
  endpoint,
  model,
  virtualKey,
  maxTokens,
  contextWindow,
  temperature,
  topP,
  system,
} = {}) {
  const url = String(endpoint || '').trim()
  const m = String(model || '').trim()
  const key = String(virtualKey || '').trim()
  if (!url || !m || !key) return null
  const body = {
    model: m,
    messages: [{ role: 'user', content: 'hello' }],
  }
  const sys = String(system || '').trim()
  if (sys) body.system = sys
  assignChatSamplingParams(body, {
    temperature,
    topP,
    maxTokens,
    contextWindow,
    protocol: 'anthropic',
  })
  return {
    url,
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body,
    model: m,
    protocol: 'anthropic',
  }
}

export function isPlaceholderApiKey (authHeader) {
  const value = String(authHeader || '').trim()
  if (!value) return true
  const token = value.replace(/^Bearer\s+/i, '').trim()
  if (!token) return true
  return /<\s*api\s*key\s*>/i.test(token) || /<\s*api\s*key\s*>/i.test(value)
}

export function buildAiproxyCurlExample ({ endpoint, model, virtualKey = '<API Key>' } = {}) {
  const url = endpoint || '<endpoint>/ai/openai/v1/chat/completions'
  const m = model || 'your-model'
  const key = virtualKey || '<API Key>'
  return [
    `curl -X POST '${url}' \\`,
    `  -H 'Authorization: Bearer ${key}' \\`,
    '  -H \'Content-Type: application/json\' \\',
    `  -d '{"model":"${m}","messages":[{"role":"user","content":"hello"}]}'`,
  ].join('\n')
}

export function buildChatTestRequestConfig ({
  endpoint,
  model,
  virtualKey,
  maxTokens,
  temperature,
  topP,
  system,
} = {}) {
  const url = String(endpoint || '').trim()
  const m = String(model || '').trim()
  const key = String(virtualKey || '').trim()
  if (!url || !m || !key) return null
  const sys = String(system || '').trim()
  const messages = sys
    ? [{ role: 'system', content: sys }, { role: 'user', content: 'hello' }]
    : [{ role: 'user', content: 'hello' }]
  const body = {
    model: m,
    messages,
  }
  assignChatSamplingParams(body, {
    temperature,
    topP,
    maxTokens,
    protocol: 'openai',
  })
  return {
    url,
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body,
    model: m,
    protocol: 'openai',
  }
}

function jsonBody (payload) {
  return JSON.stringify(payload)
}

/** curl for POST /embeddings. */
export function buildEmbeddingsCurlExample ({ endpoint, model, virtualKey = '<API Key>', input } = {}) {
  const url = endpoint || '<endpoint>/ai/openai/v1/embeddings'
  const m = model || 'your-model'
  const key = virtualKey || '<API Key>'
  const texts = Array.isArray(input) && input.length ? input : ['hello world']
  return [
    `curl -X POST '${url}' \\`,
    `  -H 'Authorization: Bearer ${key}' \\`,
    '  -H \'Content-Type: application/json\' \\',
    `  -d '${jsonBody({ model: m, input: texts })}'`,
  ].join('\n')
}

/** curl for POST /rerank. */
export function buildRerankCurlExample ({
  endpoint,
  model,
  virtualKey = '<API Key>',
  query = 'hello',
  documents,
  topN,
} = {}) {
  const url = endpoint || '<endpoint>/ai/openai/v1/rerank'
  const m = model || 'your-model'
  const key = virtualKey || '<API Key>'
  const docs = Array.isArray(documents) && documents.length ? documents : ['hello', 'world']
  const payload = { model: m, query, documents: docs }
  if (topN > 0) payload.top_n = topN
  return [
    `curl -X POST '${url}' \\`,
    `  -H 'Authorization: Bearer ${key}' \\`,
    '  -H \'Content-Type: application/json\' \\',
    `  -d '${jsonBody(payload)}'`,
  ].join('\n')
}

/** curl for POST /audio/speech. */
export function buildAudioSpeechCurlExample ({
  endpoint,
  model,
  virtualKey = '<API Key>',
  input = 'hello',
  voice = 'alloy',
} = {}) {
  const url = endpoint || '<endpoint>/ai/openai/v1/audio/speech'
  const m = model || 'your-model'
  const key = virtualKey || '<API Key>'
  return [
    `curl -X POST '${url}' \\`,
    `  -H 'Authorization: Bearer ${key}' \\`,
    '  -H \'Content-Type: application/json\' \\',
    `  -d '${jsonBody({ model: m, input, voice })}' \\`,
    '  --output speech.mp3',
  ].join('\n')
}

/** curl for POST /audio/transcriptions (multipart). */
export function buildAudioTranscriptionsCurlExample ({
  endpoint,
  model,
  virtualKey = '<API Key>',
  file = './audio.wav',
} = {}) {
  const url = endpoint || '<endpoint>/ai/openai/v1/audio/transcriptions'
  const m = model || 'your-model'
  const key = virtualKey || '<API Key>'
  return [
    `curl -X POST '${url}' \\`,
    `  -H 'Authorization: Bearer ${key}' \\`,
    `  -F 'model=${m}' \\`,
    `  -F 'file=@${file}'`,
  ].join('\n')
}

/** curl for POST /images/generations. */
export function buildImagesGenerationsCurlExample ({
  endpoint,
  model,
  virtualKey = '<API Key>',
  prompt = 'a cat',
} = {}) {
  const url = endpoint || '<endpoint>/ai/openai/v1/images/generations'
  const m = model || 'your-model'
  const key = virtualKey || '<API Key>'
  return [
    `curl -X POST '${url}' \\`,
    `  -H 'Authorization: Bearer ${key}' \\`,
    '  -H \'Content-Type: application/json\' \\',
    `  -d '${jsonBody({ model: m, prompt, n: 1 })}'`,
  ].join('\n')
}

/** curl for POST /images/edits (multipart). */
export function buildImagesEditsCurlExample ({
  endpoint,
  model,
  virtualKey = '<API Key>',
  prompt = 'make it sunny',
  imageFile = 'image.png',
  maskFile = '',
} = {}) {
  const url = endpoint || '<endpoint>/ai/openai/v1/images/edits'
  const m = model || 'your-model'
  const key = virtualKey || '<API Key>'
  const lines = [
    `curl -X POST '${url}' \\`,
    `  -H 'Authorization: Bearer ${key}' \\`,
    `  -F model='${m}' \\`,
    `  -F prompt='${prompt}' \\`,
    `  -F image='@${imageFile}' \\`,
    "  -F response_format='b64_json'",
  ]
  if (maskFile) {
    lines[lines.length - 1] += ' \\'
    lines.push(`  -F mask='@${maskFile}'`)
  }
  return lines.join('\n')
}

async function fetchServiceApiServer (vm) {
  const fromStore = normalizeBaseUrl(vm?.$store?.getters?.globalConfig?.api_server)
  if (fromStore) return fromStore
  try {
    const manager = new Manager('service_settings', 'v1')
    const { data } = await manager.list()
    return normalizeBaseUrl(data?.common?.api_server)
  } catch (e) {
    return ''
  }
}

async function fetchProxyNodeAccessAddressOnly (vm, nodeId) {
  if (!nodeId) return ''
  try {
    const manager = new Manager('ai_proxy_nodes')
    const { data } = await manager.get({
      id: nodeId,
      params: { scope: getAiproxyResourceScope('ai_proxy_nodes', vm) },
    })
    return normalizeBaseUrl(data?.access_address)
  } catch (e) {
    return ''
  }
}

async function fetchNodeAddress (vm, nodeId) {
  if (!nodeId) return ''
  try {
    const manager = new Manager('ai_proxy_nodes')
    const { data } = await manager.get({
      id: nodeId,
      params: { scope: getAiproxyResourceScope('ai_proxy_nodes', vm) },
    })
    return normalizeBaseUrl(data?.address)
  } catch (e) {
    return ''
  }
}

async function fetchRoutingProxyNodeId (vm, routingId) {
  if (!routingId) return ''
  try {
    const manager = new Manager('ai_routings')
    const { data } = await manager.get({
      id: routingId,
      params: {
        scope: getAiproxyResourceScope('ai_routings', vm),
        details: true,
      },
    })
    return String(data?.ai_proxy_node_id || '').trim()
  } catch (e) {
    return ''
  }
}

async function fetchPublicAiproxyEndpoint (vm) {
  try {
    const manager = new Manager('endpoints', 'v1')
    const { data: { data = [] } } = await manager.list({
      params: {
        service: 'aiproxy',
        interface: 'public',
        limit: 20,
      },
    })
    const urls = (data || [])
      .map(item => normalizeBaseUrl(item.url))
      .filter(Boolean)
    const https = urls.find(u => u.startsWith('https://'))
    return https || urls[0] || ''
  } catch (e) {
    return ''
  }
}

async function fetchPrimaryProxyNodeAccessAddressOnly (vm) {
  try {
    const manager = new Manager('ai_proxy_nodes')
    const { data: { data = [] } } = await manager.list({
      params: {
        scope: getAiproxyResourceScope('ai_proxy_nodes', vm),
        limit: 20,
      },
    })
    const rows = data || []
    const primary = rows.find(item => item.id === 'primary' || item.name === 'primary')
    const picked = primary || rows.find(item => item.enabled && item.is_active) || rows[0]
    return normalizeBaseUrl(picked?.access_address)
  } catch (e) {
    return ''
  }
}

async function fetchPrimaryProxyNodeAddress (vm) {
  try {
    const manager = new Manager('ai_proxy_nodes')
    const { data: { data = [] } } = await manager.list({
      params: {
        scope: getAiproxyResourceScope('ai_proxy_nodes', vm),
        limit: 20,
      },
    })
    const rows = data || []
    const primary = rows.find(item => item.id === 'primary' || item.name === 'primary')
    const picked = primary || rows.find(item => item.enabled && item.is_active) || rows[0]
    return normalizeBaseUrl(picked?.address)
  } catch (e) {
    return ''
  }
}

async function resolveAiproxyBaseUrlLegacy (vm, { routingId, nodeId } = {}) {
  const fromServiceSettings = await fetchServiceApiServer(vm)
  if (fromServiceSettings) return fromServiceSettings

  const rid = String(routingId || '').trim()
  let boundNodeId = String(nodeId || '').trim()
  if (rid && !boundNodeId) {
    boundNodeId = await fetchRoutingProxyNodeId(vm, rid)
  }
  const fromNode = await fetchNodeAddress(vm, boundNodeId)
  if (fromNode) return fromNode

  const fromEndpoint = await fetchPublicAiproxyEndpoint(vm)
  if (fromEndpoint) return fromEndpoint

  return fetchPrimaryProxyNodeAddress(vm)
}

/** Prefer routing-bound proxy node access_address; fall back to legacy resolution. */
export async function resolveAiproxyBaseUrl (vm, { routingId } = {}) {
  const rid = String(routingId || '').trim()
  let nodeId = ''
  if (rid) {
    nodeId = await fetchRoutingProxyNodeId(vm, rid)
    if (nodeId) {
      const fromAccess = await fetchProxyNodeAccessAddressOnly(vm, nodeId)
      if (fromAccess) return fromAccess
    }
  } else {
    const fromPrimaryAccess = await fetchPrimaryProxyNodeAccessAddressOnly(vm)
    if (fromPrimaryAccess) return fromPrimaryAccess
  }
  return resolveAiproxyBaseUrlLegacy(vm, { routingId: rid, nodeId })
}

export async function resolveAiproxyChatCompletionsUrl (vm, { routingId } = {}) {
  const base = await resolveAiproxyBaseUrl(vm, { routingId })
  return buildChatCompletionsUrl(base)
}

/** Resolve the category-specific OpenAI inference URL for a routing. */
export async function resolveAiproxyEndpointUrl (vm, { routingId, category } = {}) {
  const base = await resolveAiproxyBaseUrl(vm, { routingId })
  return buildOpenAIEndpointUrl(base, category)
}

export async function resolveAiproxyOpenAIBaseUrl (vm, { routingId } = {}) {
  const base = await resolveAiproxyBaseUrl(vm, { routingId })
  return buildOpenAIBaseUrl(base)
}

export async function resolveAiproxyAnthropicBaseUrl (vm, { routingId } = {}) {
  const base = await resolveAiproxyBaseUrl(vm, { routingId })
  return buildAnthropicBaseUrl(base)
}

export async function resolveAiproxyAnthropicMessagesUrl (vm, { routingId } = {}) {
  const base = await resolveAiproxyBaseUrl(vm, { routingId })
  return buildAnthropicMessagesUrl(base)
}
