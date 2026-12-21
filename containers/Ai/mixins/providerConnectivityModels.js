/**
 * Shared helpers for provider create / set-models flows:
 * upstream /models often omits System One decision models (e.g. decision-model).
 */
const DECISION_MODEL_KEY = 'decision-model'

function defaultModelMeta (model = {}) {
  return {
    category: 'llm',
    context_window: Number(model.context_window) > 0 ? Number(model.context_window) : undefined,
    context_window_auto: Number(model.context_window) > 0,
    context_window_custom: false,
    vision: false,
  }
}

export default {
  data () {
    return {
      manualModelKeys: [],
      manualModelInput: '',
    }
  },
  methods: {
    isDecisionEndpoint (baseUrl) {
      const url = String(baseUrl || '').toLowerCase()
      return url.includes('compatible-mode') || url.includes('maas.aliyuncs.com')
    },
    ensureModelMeta (modelKey, model = {}) {
      if (!this.modelMeta[modelKey]) {
        this.$set(this.modelMeta, modelKey, defaultModelMeta(model))
      }
      if (typeof this.loadContextWindowSuggestionForKey === 'function') {
        this.loadContextWindowSuggestionForKey(modelKey)
      }
    },
    mergeManualModelsIntoAvailable () {
      const existing = new Set(this.availableModels.map(item => item.model_key))
      this.manualModelKeys.forEach((key) => {
        if (!key || existing.has(key)) return
        if (this.importedModelKeySet && this.importedModelKeySet.has(key.toLowerCase())) return
        this.availableModels.push({ model_key: key })
        this.ensureModelMeta(key)
        existing.add(key)
      })
    },
    addManualModelKey (rawKey, { select = true } = {}) {
      const key = String(rawKey || '').trim()
      if (!key) {
        this.$message.warning(this.$t('common.tips.input', [this.$t('aice.aiproxy.model_key')]))
        return false
      }
      if (this.importedModelKeySet && this.importedModelKeySet.has(key.toLowerCase())) {
        this.$message.warning(this.$t('aice.aiproxy.manual_model_already_imported'))
        return false
      }
      if (!this.manualModelKeys.includes(key)) {
        this.manualModelKeys.push(key)
      }
      if (!this.availableModels.some(item => item.model_key === key)) {
        this.availableModels.push({ model_key: key })
      }
      this.ensureModelMeta(key)
      if (select && !this.selectedModelKeys.includes(key)) {
        this.selectedModelKeys = [...this.selectedModelKeys, key]
      }
      return true
    },
    handleAddManualModel () {
      if (this.addManualModelKey(this.manualModelInput)) {
        this.manualModelInput = ''
      }
    },
    ensureDecisionModelSuggestion (baseUrl) {
      if (!this.isDecisionEndpoint(baseUrl)) return
      if (this.availableModels.some(item => item.model_key === DECISION_MODEL_KEY)) return
      if (this.importedModelKeySet && this.importedModelKeySet.has(DECISION_MODEL_KEY)) return
      this.addManualModelKey(DECISION_MODEL_KEY, { select: false })
    },
  },
}
