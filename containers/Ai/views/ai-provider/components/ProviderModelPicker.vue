<template>
  <div class="provider-model-picker">
    <selected-models-panel
      :models="normalizedRows"
      :value="selectedRowKeys"
      @input="handleSelectionChange" />
    <a-input
      v-model="search"
      allow-clear
      :placeholder="$t('common.search')"
      class="mb-2" />
    <div class="provider-model-picker-list">
      <a-table
        v-if="filteredRows.length"
        size="small"
        :pagination="false"
        :row-key="row => row.model_key"
        :columns="columns"
        :data-source="filteredRows"
        :row-selection="rowSelection"
        :scroll="{ y: scrollY }" />
      <a-empty v-else :description="emptyDescription" />
    </div>
  </div>
</template>

<script>
import { aiModelCategoryI18nKey, normalizeAiModelCategory } from '@Ai/constants/aiModelCategory'
import { formatContextWindow } from '@Ai/utils/aiproxyFormat'
import SelectedModelsPanel from './SelectedModelsPanel'

export default {
  name: 'AiProviderModelPicker',
  components: { SelectedModelsPanel },
  props: {
    models: {
      type: Array,
      default: () => [],
    },
    value: {
      type: Array,
      default: () => [],
    },
    scrollY: {
      type: Number,
      default: 300,
    },
    emptyText: {
      type: String,
      default: '',
    },
  },
  data () {
    return {
      search: '',
    }
  },
  computed: {
    normalizedRows () {
      return (this.models || []).map(item => ({
        model_key: String(item.model_key || '').trim(),
        description: item.description || '',
        category: normalizeAiModelCategory(item.category) || 'llm',
        context_window: item.context_window || 0,
      })).filter(item => item.model_key)
    },
    filteredRows () {
      const q = String(this.search || '').trim().toLowerCase()
      if (!q) return this.normalizedRows
      return this.normalizedRows.filter(item => {
        return [item.model_key, item.description, item.category].some(text => String(text || '').toLowerCase().includes(q))
      })
    },
    selectedRowKeys () {
      return Array.isArray(this.value) ? this.value : []
    },
    rowSelection () {
      return {
        selectedRowKeys: this.selectedRowKeys,
        onChange: this.handleSelectionChange,
      }
    },
    emptyDescription () {
      return this.emptyText || this.$t('aice.aiproxy.set_models_none')
    },
    columns () {
      return [
        {
          title: this.$t('aice.aiproxy.model_key'),
          dataIndex: 'model_key',
          key: 'model_key',
          ellipsis: true,
          customRender: (text, row) => {
            const nodes = [<span>{text}</span>]
            if (row.description) {
              nodes.push(<div class="text-color-help provider-model-desc">{row.description}</div>)
            }
            return nodes
          },
        },
        {
          title: this.$t('aice.aiproxy.category'),
          dataIndex: 'category',
          key: 'category',
          width: 120,
          customRender: (text) => this.categoryTag(text),
        },
        {
          title: this.$t('aice.aiproxy.context_window'),
          dataIndex: 'context_window',
          key: 'context_window',
          width: 160,
          customRender: (text) => formatContextWindow(text),
        },
      ]
    },
  },
  methods: {
    handleSelectionChange (keys) {
      const allowed = new Set(this.normalizedRows.map(row => row.model_key))
      const seen = new Set()
      const next = []
      ;(keys || []).forEach(key => {
        const normalized = String(key || '').trim()
        if (!normalized || !allowed.has(normalized) || seen.has(normalized)) return
        seen.add(normalized)
        next.push(normalized)
      })
      this.$emit('input', next)
    },
    categoryTag (category) {
      const value = normalizeAiModelCategory(category) || 'llm'
      return <a-tag>{this.$t(aiModelCategoryI18nKey(value))}</a-tag>
    },
  },
}
</script>

<style lang="less" scoped>
.provider-model-picker-list {
  width: 100%;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  overflow: hidden;
  padding: 8px;
}
.provider-model-desc {
  font-size: 12px;
  white-space: normal;
}
</style>
