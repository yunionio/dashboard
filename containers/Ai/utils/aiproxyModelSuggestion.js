import { Manager } from '@/utils/manager'
import { getAiproxyResourceScope } from '@Ai/constants/aiproxyResources'

const suggestionCache = new Map()

function parseSuggestionResponse (res, modelKey) {
  let body = (res && res.data) || res || {}
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch (e) {
      body = {}
    }
  }
  if (body && typeof body === 'object') {
    if (body.ai_proxy_model_suggestion) {
      body = body.ai_proxy_model_suggestion
    } else if (body.data && !Array.isArray(body.data) && typeof body.data === 'object') {
      body = body.data.ai_proxy_model_suggestion || body.data
    }
  }
  if (!body || typeof body !== 'object') return null
  const contextWindow = Number(body.context_window)
  return {
    model_key: String(body.model_key || modelKey || '').trim(),
    context_window: Number.isFinite(contextWindow) && contextWindow > 0 ? Math.floor(contextWindow) : 0,
    description: String(body.description || '').trim(),
  }
}

export async function fetchModelContextWindowSuggestion (modelKey, { vm, useCache = true } = {}) {
  const key = String(modelKey || '').trim()
  if (!key) return null
  const cacheKey = key.toLowerCase()
  if (useCache && suggestionCache.has(cacheKey)) {
    return suggestionCache.get(cacheKey)
  }
  try {
    const params = { model_key: key }
    if (vm) {
      try {
        params.scope = getAiproxyResourceScope('ai_models', vm)
      } catch (e) {
        // suggestion lookup is best-effort
      }
    }
    const res = await new Manager('ai_proxy_model_suggestion', 'v2').list({ params })
    const suggestion = parseSuggestionResponse(res, key)
    if (suggestion) {
      suggestionCache.set(cacheKey, suggestion)
    }
    return suggestion
  } catch (e) {
    return null
  }
}

export async function enrichModelContextWindowSuggestions (models, opts = {}) {
  const rows = Array.isArray(models) ? models : []
  const missing = rows.filter(item => item && item.model_key && !(Number(item.context_window) > 0))
  if (!missing.length) return rows
  await Promise.all(missing.map(async (item) => {
    const suggestion = await fetchModelContextWindowSuggestion(item.model_key, opts)
    if (suggestion && suggestion.context_window > 0) {
      item.context_window = suggestion.context_window
    }
  }))
  return rows
}
