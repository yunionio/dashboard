<template>
  <div class="selected-models-panel">
    <div class="selected-models-header">
      <span class="selected-models-title">{{ $t('aice.aiproxy.selected_models_count', [selectedRows.length]) }}</span>
      <a-button
        v-if="selectedRows.length"
        type="link"
        size="small"
        class="selected-models-clear"
        @click="clearAll">
        {{ $t('aice.aiproxy.clear_selected_models') }}
      </a-button>
    </div>
    <div v-if="selectedRows.length" class="selected-models-tags">
      <a-tag
        v-for="row in selectedRows"
        :key="row.model_key"
        closable
        class="selected-models-tag"
        @close="removeModel(row.model_key)">
        {{ row.model_key }}
      </a-tag>
    </div>
    <div v-else class="selected-models-empty text-color-help">
      {{ $t('aice.aiproxy.no_selected_models') }}
    </div>
  </div>
</template>

<script>
export default {
  name: 'AiProviderSelectedModelsPanel',
  props: {
    models: {
      type: Array,
      default: () => [],
    },
    value: {
      type: Array,
      default: () => [],
    },
  },
  computed: {
    selectedRows () {
      const modelMap = new Map()
      ;(this.models || []).forEach(item => {
        const key = String(item?.model_key || '').trim()
        if (key) modelMap.set(key, item)
      })
      return (Array.isArray(this.value) ? this.value : [])
        .map(key => String(key || '').trim())
        .filter(Boolean)
        .map(key => modelMap.get(key) || { model_key: key })
    },
  },
  methods: {
    removeModel (modelKey) {
      this.$emit('input', (Array.isArray(this.value) ? this.value : []).filter(key => key !== modelKey))
    },
    clearAll () {
      this.$emit('input', [])
    },
  },
}
</script>

<style lang="less" scoped>
.selected-models-panel {
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  padding: 8px;
  margin-bottom: 12px;
  background: #fafafa;
}
.selected-models-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 24px;
}
.selected-models-title {
  color: rgba(0, 0, 0, 0.65);
  font-size: 13px;
}
.selected-models-clear {
  padding: 0;
  height: auto;
}
.selected-models-tags {
  max-height: 120px;
  overflow-y: auto;
  margin-top: 4px;
}
.selected-models-tag {
  margin-right: 4px;
  margin-bottom: 4px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.selected-models-empty {
  font-size: 12px;
  padding: 4px 0;
}
</style>
