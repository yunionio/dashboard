<template>
  <base-dialog :width="760" @cancel="cancelDialog">
    <div slot="header">{{ $t('table.action.modify') }}</div>
    <div slot="body">
      <a-form-model ref="form" :model="form" :rules="rules" :label-col="{ span: 5 }" :wrapper-col="{ span: 17 }">
        <a-form-model-item :label="$t('aice.aiproxy.model_key')" prop="model_key">
          <a-input v-model="form.model_key" />
        </a-form-model-item>
        <a-form-model-item :label="$t('aice.aiproxy.category')" prop="category">
          <model-category-select v-model="form.category" />
          <div v-if="categoryHintKey" class="text-color-help mt-1">{{ $t(categoryHintKey) }}</div>
        </a-form-model-item>
        <a-form-model-item :label="$t('aice.aiproxy.context_window')">
          <a-select
            :value="contextWindowChoice"
            :options="contextWindowOptions"
            style="width: 100%"
            @change="handleContextWindowChoice" />
          <a-input-number
            v-if="contextWindowChoice === 'custom'"
            v-model="form.context_window"
            :min="0"
            :step="1024"
            style="width: 100%"
            class="mt-2"
            @change="handleContextWindowCustomInput" />
          <div v-if="form.context_window > 0" class="text-color-help mt-1">
            {{ formatContextWindow(form.context_window) }}
          </div>
          <div v-if="contextWindowSuggestion > 0 && !isCurrentContextWindowSuggestion" class="text-color-help mt-1">
            {{ $t('aice.aiproxy.context_window_suggestion') }}: {{ formatContextWindow(contextWindowSuggestion) }}
            <a-button type="link" size="small" @click="applyContextWindowSuggestion">
              {{ $t('aice.aiproxy.context_window_use_suggestion') }}
            </a-button>
          </div>
          <div v-else-if="contextWindowSuggestion > 0 && isCurrentContextWindowSuggestion && !contextWindowTouched" class="text-color-help mt-1">
            {{ $t('aice.aiproxy.context_window_auto') }}: {{ formatContextWindow(contextWindowSuggestion) }}
          </div>
          <div v-else-if="!contextWindowSuggestion && !contextWindowTouched" class="text-color-help mt-1">
            {{ $t('aice.aiproxy.context_window_unknown') }}
          </div>
        </a-form-model-item>
      </a-form-model>
    </div>
    <div slot="footer">
      <form-actions :loading="loading" @ok="handleConfirm" @cancel="cancelDialog" />
    </div>
  </base-dialog>
</template>

<script>
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import { validateModelForm } from '@/utils/validate'
import {
  CONTEXT_WINDOW_PRESETS,
  defaultModelEndpoints,
  formatContextWindow,
  isContextWindowPreset,
  pricingFromForm,
  pricingToForm,
} from '@Ai/utils/aiproxyFormat'
import { fetchModelContextWindowSuggestion } from '@Ai/utils/aiproxyModelSuggestion'
import ModelCategorySelect from '@Ai/sections/ModelCategorySelect'
import {
  isChatCategory,
  isEmbeddingCategory,
  isRerankCategory,
  normalizeAiModelCategory,
} from '@Ai/constants/aiModelCategory'

function modelFromData (data = {}) {
  const modalities = data.input_modalities || data.config?.input_modalities || []
  return {
    category: normalizeAiModelCategory(data.config?.category) || 'llm',
    native_vision: Array.isArray(modalities) && modalities.includes('image'),
  }
}

export default {
  name: 'AiModelFormDialog',
  components: { ModelCategorySelect },
  mixins: [DialogMixin, WindowsMixin],
  data () {
    const data = this.params.data[0] || {}
    const storedContextWindow = Number(data.context_window) || 0
    const suggestionContextWindow = Number(data.context_window_suggestion) || 0
    const initialContextWindow = storedContextWindow > 0 ? storedContextWindow : suggestionContextWindow
    const initialTouched = storedContextWindow > 0 &&
      (suggestionContextWindow <= 0 || storedContextWindow !== suggestionContextWindow)
    return {
      loading: false,
      contextWindowTouched: initialTouched,
      contextWindowUserChanged: false,
      contextWindowCustom: initialContextWindow <= 0 || !isContextWindowPreset(initialContextWindow),
      contextWindowSuggestion: suggestionContextWindow,
      contextWindowSource: data.context_window_source || '',
      suggestionLoading: false,
      suggestionSeq: 0,
      suggestionTimer: null,
      form: {
        ai_provider_id: data.ai_provider_id || '',
        model_key: data.model_key || '',
        context_window: initialContextWindow > 0 ? initialContextWindow : undefined,
        ...modelFromData(data),
        supported_endpoints: (Array.isArray(data.supported_endpoints) && data.supported_endpoints.length)
          ? [...data.supported_endpoints]
          : defaultModelEndpoints(normalizeAiModelCategory(data.config?.category) || 'llm'),
        protocols: (Array.isArray(data.protocols) && data.protocols.length)
          ? [...data.protocols]
          : ['openai', 'anthropic'],
        pricing: pricingToForm(data.pricing || {}),
        cost_tier: data.cost_tier || '',
        capability_tier: data.capability_tier || '',
        source: data.source || '',
        last_synced_at: data.last_synced_at || '',
        unpriced: !!data.unpriced,
      },
      rules: {
        model_key: [{ required: true, message: this.$t('common.tips.input', [this.$t('aice.aiproxy.model_key')]) }],
      },
    }
  },
  computed: {
    categoryHintKey () {
      if (isEmbeddingCategory(this.form.category)) return 'aice.aiproxy.category_hint.embedding'
      if (isRerankCategory(this.form.category)) return 'aice.aiproxy.category_hint.reranker'
      return ''
    },
    contextWindowOptions () {
      return [
        ...CONTEXT_WINDOW_PRESETS.map(item => ({ value: item.value, label: item.label })),
        { value: 'custom', label: this.$t('aice.aiproxy.context_window_custom') },
      ]
    },
    contextWindowChoice () {
      if (this.contextWindowCustom) return 'custom'
      const value = Number(this.form.context_window)
      if (value > 0 && isContextWindowPreset(value)) return value
      return 'custom'
    },
    isCurrentContextWindowSuggestion () {
      return this.contextWindowSuggestion > 0 &&
        Number(this.form.context_window) === Number(this.contextWindowSuggestion)
    },
  },
  watch: {
    'form.category' (category) {
      if (!isChatCategory(category)) {
        this.form.native_vision = false
      }
    },
    'form.model_key' (modelKey, oldModelKey) {
      if (modelKey === oldModelKey) return
      this.scheduleContextWindowSuggestion(modelKey)
    },
  },
  created () {
    if (this.form.model_key && !(this.contextWindowSuggestion > 0)) {
      this.loadContextWindowSuggestion(this.form.model_key)
    }
  },
  beforeDestroy () {
    if (this.suggestionTimer) {
      clearTimeout(this.suggestionTimer)
      this.suggestionTimer = null
    }
  },
  methods: {
    formatContextWindow,
    handleContextWindowChoice (value) {
      this.contextWindowTouched = true
      this.contextWindowUserChanged = true
      if (value === 'custom') {
        this.contextWindowCustom = true
        return
      }
      this.contextWindowCustom = false
      this.form.context_window = Number(value)
      this.contextWindowSource = Number(value) === Number(this.contextWindowSuggestion) ? 'catalog' : 'custom'
    },
    handleContextWindowCustomInput (value) {
      this.contextWindowTouched = true
      this.contextWindowUserChanged = true
      this.form.context_window = value
      this.contextWindowCustom = true
      this.contextWindowSource = 'custom'
    },
    applyContextWindowSuggestion () {
      if (!(this.contextWindowSuggestion > 0)) return
      this.form.context_window = this.contextWindowSuggestion
      this.contextWindowCustom = !isContextWindowPreset(this.contextWindowSuggestion)
      this.contextWindowTouched = true
      this.contextWindowUserChanged = true
      this.contextWindowSource = 'catalog'
    },
    scheduleContextWindowSuggestion (modelKey) {
      if (this.suggestionTimer) {
        clearTimeout(this.suggestionTimer)
        this.suggestionTimer = null
      }
      const key = String(modelKey || '').trim()
      if (!key) {
        this.contextWindowSuggestion = 0
        return
      }
      this.suggestionTimer = setTimeout(() => {
        this.suggestionTimer = null
        this.loadContextWindowSuggestion(key)
      }, 300)
    },
    async loadContextWindowSuggestion (modelKey) {
      const key = String(modelKey || '').trim()
      const seq = ++this.suggestionSeq
      if (!key) {
        this.contextWindowSuggestion = 0
        this.suggestionLoading = false
        return
      }
      this.suggestionLoading = true
      const suggestion = await fetchModelContextWindowSuggestion(key, { vm: this })
      if (seq !== this.suggestionSeq || this._isDestroyed) return
      this.suggestionLoading = false
      const value = suggestion && suggestion.context_window > 0 ? Number(suggestion.context_window) : 0
      this.contextWindowSuggestion = value
      if (!this.contextWindowUserChanged && value > 0 && Number(this.form.context_window) === value) {
        this.contextWindowTouched = false
      }
      if (!this.contextWindowTouched) {
        if (value > 0) {
          this.form.context_window = value
          this.contextWindowCustom = !isContextWindowPreset(value)
          this.contextWindowSource = 'catalog'
        } else {
          this.form.context_window = undefined
          this.contextWindowCustom = true
          this.contextWindowSource = 'unknown'
        }
      }
    },
    buildPayload () {
      const chatModel = isChatCategory(this.form.category)
      const category = normalizeAiModelCategory(this.form.category)
      const config = {}
      if (category) config.category = category
      if (chatModel && this.form.native_vision) {
        config.input_modalities = ['text', 'image']
      }
      const data = {
        ai_provider_id: this.form.ai_provider_id,
        model_key: this.form.model_key,
        config,
        context_window: this.form.context_window > 0 ? this.form.context_window : 0,
        supported_endpoints: this.form.supported_endpoints || [],
        protocols: this.form.protocols || [],
        pricing: pricingFromForm(this.form.pricing) || {},
        cost_tier: this.form.cost_tier || '',
        capability_tier: this.form.capability_tier || '',
      }
      return data
    },
    async handleConfirm () {
      await validateModelForm(this.$refs.form)
      this.loading = true
      try {
        await this.params.onManager('update', {
          id: this.params.data[0].id,
          managerArgs: { data: this.buildPayload() },
        })
        this.cancelDialog()
        this.params.refresh && this.params.refresh()
      } finally {
        this.loading = false
      }
    },
  },
}
</script>
