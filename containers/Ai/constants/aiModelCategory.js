/**
 * Model serving categories shared by aiproxy ai_model and llm_sku.
 * Values mirror backend pkg/apis/aiproxy model_category.go / pkg/apis/llm LLM_MODEL_CATEGORY_*.
 */

export const AI_MODEL_CATEGORIES = [
  'llm',
  'embedding',
  'reranker',
  'image',
  'speech_to_text',
  'text_to_speech',
]

/** i18n suffix used by aice.llm_catalog.category.* (stt/tts differ from the raw value). */
const CATEGORY_I18N_SUFFIX = {
  llm: 'llm',
  embedding: 'embedding',
  reranker: 'reranker',
  image: 'image',
  speech_to_text: 'stt',
  text_to_speech: 'tts',
}

export function normalizeAiModelCategory (value) {
  return String(value || '').trim().toLowerCase()
}

/** Empty category is legacy data and behaves like `llm` on the backend. */
export function isChatCategory (value) {
  const v = normalizeAiModelCategory(value)
  return v === '' || v === 'llm'
}

export function isEmbeddingCategory (value) {
  return normalizeAiModelCategory(value) === 'embedding'
}

export function isRerankCategory (value) {
  return normalizeAiModelCategory(value) === 'reranker'
}

export function isTtsCategory (value) {
  return normalizeAiModelCategory(value) === 'text_to_speech'
}

export function isSttCategory (value) {
  return normalizeAiModelCategory(value) === 'speech_to_text'
}

export function isImageCategory (value) {
  return normalizeAiModelCategory(value) === 'image'
}

/** Categories that need a vLLM-Omni image and --omni (GPUStack parity). */
export function isOmniServingCategory (value) {
  return isImageCategory(value) || isTtsCategory(value)
}

export function categoriesNeedOmniImage (categories = []) {
  return (Array.isArray(categories) ? categories : []).some(isOmniServingCategory)
}

export function llmImageHasOmniCapability (image) {
  const caps = Array.isArray(image?.capabilities) ? image.capabilities : []
  return caps.some(c => normalizeAiModelCategory(c) === 'omni')
}

export function aiModelCategoryI18nKey (value) {
  const v = normalizeAiModelCategory(value) || 'llm'
  const suffix = CATEGORY_I18N_SUFFIX[v] || v
  return `aice.llm_catalog.category.${suffix}`
}

/**
 * Ant Design Tag color for a category, aligned with GPUStack model-tag.tsx.
 * GPUStack uses antd5 `processing` for speech_to_text; ant-design-vue 1.x Tag has
 * no such preset (invalid name → white text). Use `purple` instead of `blue` so
 * STT stays clearly distinct from llm `green` in the list.
 * Unknown values return undefined so the tag uses the default gray style.
 */
const CATEGORY_TAG_COLOR = {
  llm: 'green',
  embedding: 'magenta',
  reranker: 'cyan',
  image: 'orange',
  speech_to_text: 'purple',
  text_to_speech: 'geekblue',
}

export function aiModelCategoryTagColor (value) {
  const v = normalizeAiModelCategory(value)
  return CATEGORY_TAG_COLOR[v]
}

/**
 * Dropdown options for selects; `vm` may be a component (uses $t) or omitted
 * (caller-provided translator).
 */
export function aiModelCategoryOptions (t) {
  const translate = typeof t === 'function' ? t : (k) => k
  return AI_MODEL_CATEGORIES.map(value => ({
    value,
    label: translate(aiModelCategoryI18nKey(value)),
  }))
}

/**
 * Effective serving category for a category list, mirroring backend
 * aiproxyModelConfigForCategories: embedding wins over reranker, otherwise the
 * first listed category is used. Empty input returns '' (unknown).
 */
export function resolveModelCategoryFromList (list) {
  const cats = []
  for (const raw of list || []) {
    const v = normalizeAiModelCategory(raw)
    if (v && !cats.includes(v)) cats.push(v)
  }
  if (cats.includes('embedding')) return 'embedding'
  if (cats.includes('reranker')) return 'reranker'
  return cats[0] || ''
}

/** Normalize a category list: lowercase, trim, de-dup; empty falls back to ['llm']. */
export function normalizeAiModelCategoryList (list) {
  const out = []
  const seen = new Set()
  for (const raw of list || []) {
    const v = normalizeAiModelCategory(raw)
    if (!v || seen.has(v)) continue
    seen.add(v)
    out.push(v)
  }
  return out.length ? out : ['llm']
}

/**
 * Coerce API / form category payloads into a clean list.
 * Accepts arrays, JSON array strings (`["llm"]`), or comma-separated text.
 * Empty input falls back to ['llm'] (same as backend NormalizeLLMModelCategories).
 */
export function parseAiModelCategories (raw) {
  if (Array.isArray(raw)) {
    return normalizeAiModelCategoryList(raw)
  }
  if (raw == null) {
    return normalizeAiModelCategoryList([])
  }
  if (typeof raw === 'string') {
    const text = raw.trim()
    if (!text) return normalizeAiModelCategoryList([])
    if (text.startsWith('[')) {
      try {
        const parsed = JSON.parse(text)
        if (Array.isArray(parsed)) {
          return normalizeAiModelCategoryList(parsed)
        }
      } catch (e) {
        // fall through to comma split
      }
    }
    return normalizeAiModelCategoryList(text.split(/[,|]/).map(s => s.trim()).filter(Boolean))
  }
  return normalizeAiModelCategoryList([])
}

/**
 * Map HuggingFace / ModelScope pipeline_tag (and similar labels) to serving categories.
 * Used by catalog / HF / MS import so STT/TTS/image/reranker are not collapsed to llm.
 */
export function inferCategoriesFromPipelineTag (tag) {
  const t = String(tag || '').trim().toLowerCase().replace(/_/g, '-')
  if (!t) return ['llm']
  if (t === 'feature-extraction' || t === 'sentence-similarity' || t === 'embedding') {
    return ['embedding', 'llm']
  }
  if (t === 'text-classification' || t === 'reranker' || t === 'sentence-ranking') {
    return ['reranker']
  }
  if (
    t === 'automatic-speech-recognition' ||
    t === 'speech-to-text' ||
    t === 'speech_to_text' ||
    t === 'asr' ||
    t === 'stt'
  ) {
    return ['speech_to_text']
  }
  if (
    t === 'text-to-speech' ||
    t === 'text_to_speech' ||
    t === 'tts' ||
    t === 'text-to-audio'
  ) {
    return ['text_to_speech']
  }
  if (
    t === 'text-to-image' ||
    t === 'image-to-image' ||
    t === 'image-text-to-image' ||
    t === 'image' ||
    t === 'any-to-any'
  ) {
    return ['image']
  }
  return ['llm']
}
