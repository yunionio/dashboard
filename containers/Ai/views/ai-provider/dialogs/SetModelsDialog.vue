<template>
  <base-dialog :width="880" @cancel="cancelDialog">
    <div slot="header">{{ $t('aice.aiproxy.add_model') }}</div>
    <div slot="body">
      <a-form-model :label-col="{ span: 4 }" :wrapper-col="{ span: 20 }">
        <a-form-model-item :label="$t('common.name')">
          <span>{{ provider.name }}</span>
        </a-form-model-item>
        <a-form-model-item :label="$t('aice.aiproxy.provider_key')">
          <aiproxy-provider-label
            :provider-key="provider.provider_key"
            :label="provider.provider_key"
            :icon-size="18" />
        </a-form-model-item>
        <a-form-model-item v-if="connectivityTested" :label="$t('aice.aiproxy.model_key')" required>
          <div class="d-flex mb-2" style="gap: 8px">
            <a-input
              v-model="manualModelInput"
              allow-clear
              :placeholder="$t('aice.aiproxy.manual_model_placeholder')"
              @pressEnter="handleAddManualModel" />
            <a-button @click="handleAddManualModel">{{ $t('aice.aiproxy.manual_model_add') }}</a-button>
          </div>
          <a-alert
            type="info"
            show-icon
            :message="$t('aice.aiproxy.manual_model_hint')"
            class="mb-2" />
          <selected-models-panel
            v-model="selectedModelKeys"
            :models="availableModels" />
          <a-input
            v-model="modelSearch"
            allow-clear
            :placeholder="$t('common.search')"
            class="mb-2" />
          <div class="provider-model-list">
            <a-table
              v-if="filteredModelRows.length"
              size="small"
              :pagination="false"
              :row-key="row => row.model_key"
              :columns="modelColumns"
              :data-source="filteredModelRows"
              :row-selection="rowSelection"
              :scroll="{ y: 280 }" />
            <div v-else class="provider-model-list-empty">
              {{ emptyModelListText }}
            </div>
          </div>
          <a-alert
            v-if="modelsSource === 'catalog'"
            type="info"
            show-icon
            :message="$t('aice.aiproxy.connectivity_models_catalog_hint')"
            class="mt-2 mb-0" />
        </a-form-model-item>
        <a-alert
          type="info"
          show-icon
          :message="connectivityTested ? $t('aice.aiproxy.set_models_hint') : $t('aice.aiproxy.connectivity_models_hint')"
          class="mb-0" />
      </a-form-model>
    </div>
    <div slot="footer">
      <form-actions :loading="loading" :ok-disabled="confirmDisabled" @ok="handleConfirm" @cancel="cancelDialog">
        <test-button slot="between" class="ml-2" :post="testPost" :is-success-alert="false" />
      </form-actions>
    </div>
  </base-dialog>
</template>

<script>
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import TestButton from '@/sections/TestButton'
import AiproxyProviderLabel from '@Ai/components/AiproxyProviderLabel'
import { fetchProviderModelKeyOptions } from '@Ai/utils/aiModelNames'
import { aiModelCategoryOptions, isChatCategory, normalizeAiModelCategory } from '@Ai/constants/aiModelCategory'
import providerConnectivityModels from '@Ai/mixins/providerConnectivityModels'
import { CONTEXT_WINDOW_PRESETS, formatContextWindow, isContextWindowPreset, unwrapAiproxyActionData } from '@Ai/utils/aiproxyFormat'
import { fetchModelContextWindowSuggestion } from '@Ai/utils/aiproxyModelSuggestion'
import SelectedModelsPanel from '../components/SelectedModelsPanel'

function defaultMeta (model = {}) {
  const modalities = Array.isArray(model.input_modalities) ? model.input_modalities : []
  const contextWindow = Number(model.context_window) > 0 ? Number(model.context_window) : undefined
  return {
    category: normalizeAiModelCategory(model.category) || 'llm',
    context_window: contextWindow,
    context_window_auto: !!contextWindow,
    context_window_custom: false,
    vision: modalities.includes('image'),
  }
}

export default {
  name: 'AiProviderSetModelsDialog',
  components: { AiproxyProviderLabel, SelectedModelsPanel, TestButton },
  mixins: [DialogMixin, WindowsMixin, providerConnectivityModels],
  data () {
    return {
      loading: false,
      connectivityTested: false,
      modelsSource: '',
      availableModels: [],
      selectedModelKeys: [],
      modelMeta: {},
      importedModelKeys: [],
      modelSearch: '',
      contextSuggestionLoading: {},
    }
  },
  computed: {
    provider () {
      return this.params.data[0] || {}
    },
    importedModelKeySet () {
      return new Set(this.importedModelKeys.map(key => String(key).toLowerCase()))
    },
    filteredModelRows () {
      const q = String(this.modelSearch || '').trim().toLowerCase()
      return this.availableModels
        .filter(item => !q || String(item.model_key).toLowerCase().includes(q))
        .map(item => ({
          model_key: item.model_key,
          ...(this.modelMeta[item.model_key] || defaultMeta(item)),
        }))
    },
    modelColumns () {
      return [
        {
          title: this.$t('aice.aiproxy.model_key'),
          dataIndex: 'model_key',
          key: 'model_key',
          ellipsis: true,
        },
        {
          title: this.$t('aice.aiproxy.category'),
          key: 'category',
          width: 150,
          customRender: (text, row) => {
            return (
              <a-select
                value={this.modelMeta[row.model_key]?.category || 'llm'}
                style="width: 100%"
                options={this.categoryOptions}
                onChange={val => this.updateModelMeta(row.model_key, 'category', val)}
              />
            )
          },
        },
        {
          title: this.$t('aice.aiproxy.context_window'),
          key: 'context_window',
          width: 200,
          customRender: (text, row) => {
            const meta = this.modelMeta[row.model_key] || {}
            const choice = this.contextWindowChoice(row)
            return (
              <div>
                <a-select
                  value={choice}
                  options={this.contextWindowOptions}
                  placeholder={this.$t('aice.aiproxy.context_window')}
                  style="width: 100%"
                  onChange={val => this.handleContextWindowChoice(row, val)}
                />
                {choice === 'custom' ? (
                  <a-input-number
                    value={meta.context_window}
                    min={0}
                    step={1024}
                    style="width: 100%; margin-top: 4px"
                    onChange={val => this.handleContextWindowCustom(row, val)}
                  />
                ) : null}
                {meta.context_window > 0 ? (
                  <div class="text-color-help" style="font-size: 12px; margin-top: 2px">
                    {formatContextWindow(meta.context_window)}
                    {meta.context_window_auto ? ` · ${this.$t('aice.aiproxy.context_window_auto')}` : ''}
                  </div>
                ) : null}
              </div>
            )
          },
        },
      ]
    },
    categoryOptions () {
      return aiModelCategoryOptions(k => this.$t(k))
    },
    contextWindowOptions () {
      return [
        ...CONTEXT_WINDOW_PRESETS.map(item => ({ value: item.value, label: item.label })),
        { value: 'custom', label: this.$t('aice.aiproxy.context_window_custom') },
      ]
    },
    rowSelection () {
      return {
        selectedRowKeys: this.selectedModelKeys,
        onChange: keys => {
          this.selectedModelKeys = keys
        },
      }
    },
    emptyModelListText () {
      if (String(this.modelSearch || '').trim() && this.availableModels.length) {
        return this.$t('aice.aiproxy.set_models_search_empty')
      }
      if (this.importedModelKeys.length) {
        return this.$t('aice.aiproxy.set_models_all_imported')
      }
      return this.$t('aice.aiproxy.set_models_none')
    },
    confirmDisabled () {
      return !this.connectivityTested || this.selectedModelKeys.length < 1
    },
  },
  created () {
    this.loadImportedModelKeys()
  },
  methods: {
    providerManager () {
      return new this.$Manager('ai_providers')
    },
    formatContextWindow,
    updateModelMeta (modelKey, field, value) {
      const prev = this.modelMeta[modelKey] || defaultMeta()
      this.$set(this.modelMeta, modelKey, {
        ...prev,
        [field]: value,
      })
    },
    contextWindowChoice (row) {
      const meta = this.modelMeta[row.model_key] || {}
      if (meta.context_window_custom) return 'custom'
      const value = Number(meta.context_window || 0)
      if (value > 0 && isContextWindowPreset(value)) return value
      return value > 0 ? 'custom' : ''
    },
    handleContextWindowChoice (row, value) {
      const prev = this.modelMeta[row.model_key] || defaultMeta(row)
      if (value === 'custom') {
        this.$set(this.modelMeta, row.model_key, {
          ...prev,
          context_window_custom: true,
          context_window_auto: false,
        })
        return
      }
      this.$set(this.modelMeta, row.model_key, {
        ...prev,
        context_window: Number(value),
        context_window_custom: false,
        context_window_auto: false,
      })
    },
    handleContextWindowCustom (row, value) {
      const prev = this.modelMeta[row.model_key] || defaultMeta(row)
      this.$set(this.modelMeta, row.model_key, {
        ...prev,
        context_window: value,
        context_window_custom: true,
        context_window_auto: false,
      })
    },
    async loadContextWindowSuggestionForKey (modelKey) {
      const key = String(modelKey || '').trim()
      if (!key) return
      if (this.contextSuggestionLoading[key]) return
      const meta = this.modelMeta[key]
      if (meta && meta.context_window > 0) return
      this.$set(this.contextSuggestionLoading, key, true)
      const suggestion = await fetchModelContextWindowSuggestion(key, { vm: this })
      this.$set(this.contextSuggestionLoading, key, false)
      const value = suggestion && suggestion.context_window > 0 ? Number(suggestion.context_window) : 0
      if (value <= 0) return
      const current = this.modelMeta[key] || defaultMeta({ model_key: key })
      if (current.context_window > 0) return
      this.$set(this.modelMeta, key, {
        ...current,
        context_window: value,
        context_window_custom: false,
        context_window_auto: true,
      })
    },
    async loadImportedModelKeys () {
      const options = await fetchProviderModelKeyOptions(this.provider.id, { vm: this })
      this.importedModelKeys = (options || []).map(item => String(item.value || '').trim()).filter(Boolean)
    },
    excludeImportedModels (models) {
      return (models || []).filter(item => {
        const key = String(item?.model_key || '').trim()
        return key && !this.importedModelKeySet.has(key.toLowerCase())
      })
    },
    applyConnectivityTestResult (data, preserveSelection = false) {
      const models = this.excludeImportedModels(Array.isArray(data?.models) ? data.models : [])
      this.modelsSource = data?.models_source || ''
      this.availableModels = models.map(item => ({
        model_key: String(item.model_key).trim(),
        description: item.description || '',
        category: normalizeAiModelCategory(item.category) || 'llm',
        context_window: item.context_window > 0 ? item.context_window : undefined,
        input_modalities: Array.isArray(item.input_modalities) ? [...item.input_modalities] : [],
        source: item.source || this.modelsSource || 'manual',
      }))
      const nextMeta = { ...this.modelMeta }
      this.availableModels.forEach(item => {
        if (!nextMeta[item.model_key]) {
          nextMeta[item.model_key] = defaultMeta(item)
        } else if (!nextMeta[item.model_key].context_window && item.context_window) {
          nextMeta[item.model_key] = {
            ...nextMeta[item.model_key],
            context_window: item.context_window,
            context_window_auto: true,
          }
        }
      })
      this.modelMeta = nextMeta
      this.availableModels.forEach(item => {
        const meta = this.modelMeta[item.model_key]
        if (!meta || !(meta.context_window > 0)) {
          this.loadContextWindowSuggestionForKey(item.model_key)
        }
      })
      this.mergeManualModelsIntoAvailable()
      this.ensureDecisionModelSuggestion(this.provider.config?.base_url)
      const keys = this.availableModels.map(item => item.model_key)
      if (preserveSelection && this.selectedModelKeys.length) {
        this.selectedModelKeys = this.selectedModelKeys.filter(key => keys.includes(key))
      } else {
        this.selectedModelKeys = []
      }
      this.connectivityTested = true
    },
    buildSetModelsPayload () {
      return {
        models: this.selectedModelKeys.map(key => {
          const meta = this.modelMeta[key] || defaultMeta()
          const model = this.availableModels.find(row => row.model_key === key) || {}
          const item = {
            model_key: key,
            source: model.source || this.modelsSource || 'manual',
          }
          if (model.description) item.description = model.description
          if (meta.category) item.category = meta.category
          if (meta.context_window > 0) item.context_window = meta.context_window
          // Vision delegation is chat-only; never send modalities for
          // embedding/reranker rows.
          if (meta.vision && isChatCategory(meta.category)) item.input_modalities = ['text', 'image']
          return item
        }),
      }
    },
    isChatRow (row) {
      const meta = this.modelMeta[row.model_key] || defaultMeta()
      return isChatCategory(meta.category)
    },
    async probeConnectivity ({ preserveSelection = false } = {}) {
      await this.loadImportedModelKeys()
      const { data } = await this.providerManager().performAction({
        id: this.provider.id,
        action: 'test-connectivity',
        timeout: 65000,
      })
      this.applyConnectivityTestResult(data, preserveSelection)
      return data
    },
    async testPost () {
      await this.probeConnectivity()
      const count = this.availableModels.length
      const description = this.modelsSource === 'catalog'
        ? this.$t('aice.aiproxy.connectivity_models_catalog_found', [count])
        : this.$t('aice.aiproxy.connectivity_models_found', [count])
      this.$notification.success({
        message: this.$t('common_270'),
        description,
      })
    },
    async handleConfirm () {
      if (this.confirmDisabled) {
        this.$message.warning(this.$t('aice.aiproxy.connectivity_models_required'))
        return
      }
      this.loading = true
      try {
        await this.probeConnectivity({ preserveSelection: true })
        if (!this.selectedModelKeys.length) {
          this.$message.warning(this.$t('aice.aiproxy.connectivity_models_required'))
          return
        }
        const res = await this.providerManager().performAction({
          id: this.provider.id,
          action: 'set-models',
          data: this.buildSetModelsPayload(),
        })
        const payload = unwrapAiproxyActionData(res, 'ai_provider') || {}
        const added = Number(payload.added_count || (Array.isArray(payload.added) ? payload.added.length : 0))
        const skipped = Number(payload.skipped_count || (Array.isArray(payload.skipped) ? payload.skipped.length : 0))
        if ('added_count' in payload || Array.isArray(payload.added)) {
          this.$notification.success({
            message: this.$t('aice.aiproxy.add_model'),
            description: this.$t('aice.aiproxy.set_models_result', [added, skipped]),
          })
        }
        this.cancelDialog()
        this.params.refresh && this.params.refresh()
      } finally {
        this.loading = false
      }
    },
  },
}
</script>

<style scoped>
.provider-model-list {
  width: 100%;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  overflow: hidden;
}

.provider-model-list-empty {
  color: rgba(0, 0, 0, 0.45);
  text-align: center;
  padding: 24px 8px;
  line-height: 1.5;
}
</style>
