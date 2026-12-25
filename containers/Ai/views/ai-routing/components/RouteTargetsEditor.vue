<template>
  <div class="route-targets-editor">
    <div class="route-target-rule-hint">
      <a-icon type="info-circle" class="route-target-rule-icon" />
      <span>{{ $t('aice.aiproxy.route_targets_priority_weight_hint') }}</span>
    </div>
    <div class="route-targets-table">
      <div class="routing-binding-labels">
        <span>{{ $t('aice.aiproxy.route_target_provider_type') }}</span>
        <span>{{ $t('aice.aiproxy.provider') }}</span>
        <span>{{ $t('aice.aiproxy.model') }}</span>
        <span :title="$t('aice.aiproxy.target_priority')">{{ $t('aice.aiproxy.target_priority_short') }}</span>
        <span :title="$t('aice.aiproxy.target_weight')">{{ $t('aice.aiproxy.target_weight_short') }}</span>
        <span />
      </div>
      <div class="route-targets-table-body">
        <div
          v-for="(item, index) in normalizedTargets"
          :key="item._key"
          class="route-target-card">
      <div class="route-target-field-cell route-target-provider-type-cell">
        <div class="route-target-field-label">{{ $t('aice.aiproxy.route_target_provider_type') }}</div>
        <a-select
          :value="rowProviderKind(item) || undefined"
          option-label-prop="label"
          :placeholder="$t('aice.aiproxy.route_target_provider_type_placeholder')"
          style="width: 100%"
          @change="v => onProviderTypeChange(index, v)">
          <a-select-option
            v-for="option in providerKindOptions"
            :key="option.value"
            :value="option.value"
            :label="option.label">
            {{ option.label }}
          </a-select-option>
        </a-select>
      </div>
      <div class="route-target-field-cell route-target-provider-cell">
        <div class="route-target-field-label">{{ $t('aice.aiproxy.provider') }}</div>
        <a-select
          :value="rowProviderId(item) || undefined"
          show-search
          allow-clear
          option-filter-prop="label"
          option-label-prop="label"
          :disabled="!rowProviderKind(item)"
          :placeholder="$t('aice.aiproxy.route_target_provider_placeholder')"
          style="width: 100%"
          @change="v => onProviderChange(index, v)">
          <a-select-option
            v-for="provider in rowProviderOptions(item)"
            :key="provider.providerId"
            :value="provider.providerId"
            :label="provider.providerName">
            <div class="route-target-option">
              <span class="route-target-option-logo">
                <aiproxy-provider-icon :provider-key="provider.providerKey" :size="22" />
              </span>
              <div class="route-target-option-main">
                <div class="route-target-option-name">{{ provider.providerName }}</div>
                <div class="route-target-option-meta">
                  <span>{{ kindLabel(provider.providerKind) }}</span>
                  <span>·</span>
                  <span>{{ $t('aice.aiproxy.route_models_provider_model_count', [provider.modelCount]) }}</span>
                </div>
              </div>
            </div>
          </a-select-option>
          <a-select-option
            v-if="isDeletedProviderRow(item)"
            :value="rowProviderId(item)"
            :label="$t('aice.aiproxy.route_target_provider_deleted')">
            <div class="route-target-option">
              <span class="route-target-option-logo">
                <aiproxy-provider-icon provider-key="" :size="22" />
              </span>
              <div class="route-target-option-main">
                <div class="route-target-option-name">{{ $t('aice.aiproxy.route_target_provider_deleted') }}</div>
              </div>
            </div>
          </a-select-option>
        </a-select>
      </div>
      <div class="route-target-field-cell route-target-model-cell">
        <div class="route-target-field-label">{{ $t('aice.aiproxy.model') }}</div>
        <a-select
          :value="item.ai_model_id || undefined"
          show-search
          allow-clear
          option-filter-prop="label"
          option-label-prop="label"
          :disabled="!rowProviderId(item)"
          :placeholder="modelPlaceholder(item)"
          style="width: 100%"
          @change="v => onModelChange(index, v)">
          <a-select-option
            v-for="model in rowModelOptions(item, index)"
            :key="model.id"
            :value="model.id"
            :label="model.model_key || model.name || model.id"
            :disabled="modelOptionDisabled(model, item, index)">
            <div class="route-target-option">
              <span class="route-target-option-logo">
                <img
                  v-if="modelIcon(model)"
                  :src="modelIcon(model)"
                  class="route-target-option-img"
                  alt="" />
                <span v-else class="route-target-option-fallback">{{ modelIconLabel(model) }}</span>
              </span>
              <div class="route-target-option-main">
                <div class="route-target-option-head">
                  <span class="route-target-option-name">{{ model.model_key || model.name || model.id }}</span>
                  <span v-if="model.category" class="route-target-option-tag">{{ categoryLabel(model.category) }}</span>
                  <span class="route-target-option-context">
                    {{ $t('aice.aiproxy.context_window') }}: {{ formatContextWindow(model.context_window) }}
                  </span>
                </div>
                <div v-if="model.name && model.name !== model.model_key" class="route-target-option-meta">
                  {{ model.name }}
                </div>
                <div v-if="modelModalities(model)" class="route-target-option-meta">
                  {{ modelModalities(model) }}
                </div>
                <div v-if="isUsedElsewhere(model, item, index)" class="route-target-option-status">
                  {{ $t('aice.aiproxy.route_target_model_already_added') }}
                </div>
                <div v-else-if="model.available === false" class="route-target-option-status text-color-danger">
                  {{ reasonLabel(model.unavailableReason) }}
                </div>
              </div>
            </div>
          </a-select-option>
        </a-select>
        <div v-if="selectedModelUnavailable(item)" class="route-target-model-warning">
          <a-tag color="red">{{ reasonLabel(modelById(item.ai_model_id).unavailableReason) }}</a-tag>
          <a-button
            type="link"
            size="small"
            @click="$emit('configure-provider', rowProviderId(item), modelById(item.ai_model_id).unavailableReason)">
            {{ $t('aice.aiproxy.go_provider_config') }}
          </a-button>
        </div>
      </div>
      <div class="route-target-field-cell">
        <div class="route-target-field-label">{{ $t('aice.aiproxy.target_priority') }}</div>
        <a-input-number
          :value="item.priority"
          :min="0"
          :placeholder="$t('aice.aiproxy.routing_binding_priority_placeholder')"
          style="width: 100%"
          @change="v => updateTarget(index, 'priority', v)" />
      </div>
      <div class="route-target-field-cell">
        <div class="route-target-field-label">{{ $t('aice.aiproxy.target_weight') }}</div>
        <a-input-number
          :value="item.weight"
          :min="1"
          :max="100"
          :precision="0"
          :placeholder="$t('aice.aiproxy.routing_binding_weight_placeholder')"
          :title="$t('aice.aiproxy.target_weight_hint')"
          style="width: 100%"
          @change="v => updateTarget(index, 'weight', v)" />
      </div>
      <div class="route-target-actions">
        <a-button
          shape="circle"
          icon="plus"
          size="small"
          class="route-target-add-btn"
          :disabled="normalizedTargets.length >= maxTargets"
          :title="$t('aice.aiproxy.route_target_add_next')"
          @click="addTargetAfter(index)" />
        <a-button
          shape="circle"
          icon="minus"
          size="small"
          class="route-target-remove-btn"
          :title="$t('table.action.delete')"
          @click="removeTarget(index)" />
        </div>
      </div>
      </div>
      <div class="route-target-order-summary">
        {{ $t('aice.aiproxy.route_targets_order_summary', [orderSummary]) }}
      </div>
    </div>
  </div>
</template>

<script>
import { aiModelCategoryI18nKey, normalizeAiModelCategory } from '@Ai/constants/aiModelCategory'
import { formatContextWindow } from '@Ai/utils/aiproxyFormat'
import { getModelIcon, getModelIconLabel } from '@Ai/utils/index'
import { ROUTE_TARGET_SOURCE, routeModelReasonLabelKey } from '@Ai/utils/aiproxyRouteCreate'
import AiproxyProviderIcon from '@Ai/components/AiproxyProviderIcon'

export default {
  name: 'AiRouteTargetsEditor',
  components: {
    AiproxyProviderIcon,
  },
  props: {
    value: {
      type: Array,
      default: () => [],
    },
    models: {
      type: Array,
      default: () => [],
    },
    maxTargets: {
      type: Number,
      default: 32,
    },
  },
  data () {
    return {
      rowSeq: 0,
    }
  },
  computed: {
    modelMap () {
      const map = {}
      ;(this.models || []).forEach(model => {
        if (model && model.id) map[model.id] = model
      })
      return map
    },
    providerOptions () {
      const map = new Map()
      ;(this.models || []).forEach(model => {
        if (!model || !model.providerId || model.providerMissing) return
        let provider = map.get(model.providerId)
        if (!provider) {
          provider = {
            providerId: model.providerId,
            providerKey: model.providerKey || '',
            providerName: model.providerName || model.providerId,
            providerKind: this.modelSource(model),
            modelCount: 0,
          }
          map.set(model.providerId, provider)
        }
        provider.modelCount += 1
      })
      return Array.from(map.values())
    },
    sortedProviderOptions () {
      return this.providerOptions.slice().sort((a, b) => (
        String(a.providerName || '').localeCompare(String(b.providerName || ''))
      ))
    },
    externalProviderOptions () {
      return this.sortedProviderOptions.filter(provider => provider.providerKind !== ROUTE_TARGET_SOURCE.DEPLOYMENT)
    },
    internalProviderOptions () {
      return this.sortedProviderOptions.filter(provider => provider.providerKind === ROUTE_TARGET_SOURCE.DEPLOYMENT)
    },
    providerKindOptions () {
      return [
        { value: ROUTE_TARGET_SOURCE.PUBLIC, label: this.kindLabel(ROUTE_TARGET_SOURCE.PUBLIC) },
        { value: ROUTE_TARGET_SOURCE.DEPLOYMENT, label: this.kindLabel(ROUTE_TARGET_SOURCE.DEPLOYMENT) },
      ]
    },
    normalizedTargets () {
      const rows = Array.isArray(this.value) ? this.value : []
      if (!rows.length) return [this.blankTarget()]
      return rows.map((item, index) => this.normalizeRow(item, index))
    },
    orderSummary () {
      const rows = this.normalizedTargets
        .filter(item => item && item.ai_model_id)
        .sort((a, b) => {
          const pa = Number(a.priority)
          const pb = Number(b.priority)
          const na = Number.isFinite(pa) ? pa : 0
          const nb = Number.isFinite(pb) ? pb : 0
          return na - nb
        })
      return rows.map(item => {
        const model = this.modelById(item.ai_model_id)
        const name = (model && (model.model_key || model.name)) || item.ai_model_id || '-'
        const priority = Number.isFinite(Number(item.priority)) ? Number(item.priority) : 0
        return `${name}(${priority})`
      }).join(' → ') || '-'
    },
  },
  methods: {
    formatContextWindow,

    modelIcon (model) {
      if (typeof getModelIcon !== 'function') return ''
      const key = model && (model.model_key || model.name || model.id)
      return getModelIcon(key || '') || ''
    },
    modelIconLabel (model) {
      const key = model && (model.model_key || model.name || model.id)
      if (typeof getModelIconLabel === 'function') {
        const label = getModelIconLabel(key || '')
        if (label) return label
      }
      return String(key || '?').trim().slice(0, 2).toUpperCase() || '?'
    },
    modelModalities (model) {
      if (!model || !Array.isArray(model.input_modalities) || !model.input_modalities.length) return ''
      const labelKeys = {
        text: 'aice.aiproxy.modality.text',
        image: 'aice.aiproxy.modality.image',
        audio: 'aice.aiproxy.modality.audio',
        video: 'aice.aiproxy.modality.video',
        file: 'aice.aiproxy.modality.file',
      }
      const labels = []
      model.input_modalities.forEach(item => {
        const key = labelKeys[String(item || '').trim().toLowerCase()]
        if (!key) return
        const label = this.$t(key)
        if (label && !labels.includes(label)) labels.push(label)
      })
      return labels.join(', ')
    },
    nextRowKey () {
      this.rowSeq += 1
      return `local-target-${this.rowSeq}`
    },
    blankTarget () {
      return {
        _key: 'local-target-blank',
        _provider_kind: '',
        _provider_id: '',
        ai_model_id: '',
        priority: 100,
        weight: 1,
      }
    },
    normalizeRow (item, index) {
      const row = item || {}
      const model = this.modelById(row.ai_model_id)
      const providerId = row._provider_id || (model && model.providerId) || ''
      const provider = this.providerOptions.find(p => p.providerId === providerId)
      return {
        ...row,
        _key: row._key || `target-${row.ai_model_id || index}-${index}`,
        _provider_id: providerId,
        _provider_kind: row._provider_kind || (provider && provider.providerKind) || '',
        priority: row.priority == null ? 100 : row.priority,
        weight: row.weight == null ? 1 : row.weight,
      }
    },
    modelSource (model) {
      return model && model.providerKind === ROUTE_TARGET_SOURCE.DEPLOYMENT
        ? ROUTE_TARGET_SOURCE.DEPLOYMENT
        : ROUTE_TARGET_SOURCE.PUBLIC
    },
    modelById (id) {
      return this.modelMap[id] || null
    },
    rowProviderId (row) {
      if (!row) return ''
      if (row._provider_id) return row._provider_id
      const model = this.modelById(row.ai_model_id)
      return (model && model.providerId) || ''
    },
    rowProviderKind (row) {
      if (!row) return ''
      if (row._provider_kind) return row._provider_kind
      const provider = this.providerOptions.find(p => p.providerId === this.rowProviderId(row))
      return (provider && provider.providerKind) || ''
    },
    rowProviderOptions (row) {
      const kind = this.rowProviderKind(row)
      if (!kind) return []
      return this.sortedProviderOptions.filter(provider => provider.providerKind === kind)
    },
    isDeletedProviderRow (row) {
      const providerId = this.rowProviderId(row)
      if (!providerId) return false
      return !this.providerOptions.some(provider => provider.providerId === providerId)
    },
    modelPlaceholder (row) {
      if (!this.rowProviderId(row)) return this.$t('aice.aiproxy.route_target_provider_placeholder')
      return this.$t('aice.aiproxy.route_target_model_placeholder')
    },
    rowModelOptions (row, index) {
      const providerId = this.rowProviderId(row)
      const options = (this.models || [])
        .filter(model => model && model.providerId === providerId)
        .map(model => ({ ...model }))
      if (row && row.ai_model_id && !options.some(model => model.id === row.ai_model_id)) {
        const model = this.modelById(row.ai_model_id)
        if (model) {
          options.unshift({ ...model })
        } else {
          options.unshift({
            id: row.ai_model_id,
            model_key: row.ai_model_id,
            name: row.ai_model_id,
            category: '',
            context_window: 0,
            available: false,
            unavailableReason: '',
          })
        }
      }
      return options
    },
    isUsedElsewhere (model, row, index) {
      if (!model || !model.id) return false
      return this.normalizedTargets.some((item, idx) => (
        idx !== index && item.ai_model_id === model.id
      ))
    },
    modelOptionDisabled (model, row, index) {
      if (!model) return true
      if (model.available === false) return true
      return this.isUsedElsewhere(model, row, index)
    },
    selectedModelUnavailable (row) {
      if (!row || !row.ai_model_id) return false
      const model = this.modelById(row.ai_model_id)
      return !!model && model.available === false
    },
    kindLabel (kind) {
      return this.$t(kind === ROUTE_TARGET_SOURCE.DEPLOYMENT
        ? 'aice.aiproxy.route_target_provider_kind.internal'
        : 'aice.aiproxy.route_target_provider_kind.external')
    },
    categoryLabel (category) {
      const value = normalizeAiModelCategory(category)
      return value ? this.$t(aiModelCategoryI18nKey(value)) : '-'
    },
    reasonLabel (reason) {
      const key = routeModelReasonLabelKey(reason)
      return key && this.$te(key) ? this.$t(key) : '-'
    },
    emitTargets (targets) {
      this.$emit('input', targets)
    },
    onProviderTypeChange (index, providerKind) {
      const next = this.normalizedTargets.map((item, idx) => (
        idx === index
          ? {
            ...item,
            _provider_kind: providerKind || '',
            _provider_id: '',
            ai_model_id: '',
          }
          : { ...item }
      ))
      this.emitTargets(next)
    },
    onProviderChange (index, providerId) {
      const current = this.normalizedTargets[index] || {}
      const provider = this.providerOptions.find(p => p.providerId === providerId)
      const next = this.normalizedTargets.map((item, idx) => (
        idx === index
          ? {
            ...item,
            _provider_id: providerId || '',
            _provider_kind: provider ? provider.providerKind : this.rowProviderKind(current),
            ai_model_id: '',
          }
          : { ...item }
      ))
      this.emitTargets(next)
    },
    onModelChange (index, modelId) {
      const current = this.normalizedTargets[index] || {}
      const model = modelId ? this.modelById(modelId) : null
      const next = this.normalizedTargets.map((item, idx) => (
        idx === index
          ? {
            ...item,
            ai_model_id: modelId || '',
            _provider_id: model ? (model.providerId || '') : this.rowProviderId(current),
          }
          : { ...item }
      ))
      this.emitTargets(next)
    },
    updateTarget (index, field, value) {
      const next = this.normalizedTargets.map((item, idx) => (
        idx === index ? { ...item, [field]: value } : { ...item }
      ))
      this.emitTargets(next)
    },
    addTargetAfter (index) {
      if (this.normalizedTargets.length >= this.maxTargets) {
        if (this.$message) this.$message.warning(this.$t('aice.aiproxy.models_too_many'))
        return
      }
      const current = this.normalizedTargets[index]
      if (!current || !String(current.ai_model_id || '').trim()) {
        if (this.$message) this.$message.warning(this.$t('aice.aiproxy.route_target_model_required'))
        return
      }
      const next = this.normalizedTargets.map(item => ({ ...item }))
      next.splice(index + 1, 0, {
        _key: this.nextRowKey(),
        _provider_kind: '',
        _provider_id: '',
        ai_model_id: '',
        priority: 100,
        weight: 1,
      })
      this.emitTargets(next)
    },
    removeTarget (index) {
      const next = this.normalizedTargets.filter((_, idx) => idx !== index)
      this.emitTargets(next)
    },
  },
}
</script>

<style lang="less" scoped>
.route-target-rule-hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-bottom: 8px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  line-height: 1.5;
}
.route-target-rule-icon {
  margin-top: 2px;
  color: rgba(0, 0, 0, 0.35);
}
.route-targets-table {
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  overflow: hidden;
  background: #fff;
}
.routing-binding-labels {
  display: grid;
  grid-template-columns: minmax(120px, 0.55fr) minmax(160px, 1fr) minmax(200px, 1.3fr) 92px 88px 76px;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid #f0f0f0;
  background: #fafafa;
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
}
.route-target-card {
  display: grid;
  grid-template-columns: minmax(120px, 0.55fr) minmax(160px, 1fr) minmax(200px, 1.3fr) 92px 88px 76px;
  gap: 12px;
  align-items: start;
  padding: 12px 14px;
  border-bottom: 1px solid #f0f0f0;
  background: #fff;
  transition: background 0.15s;
  &:hover {
    background: #fafafa;
  }
  &:last-child {
    border-bottom: 0;
  }
}
.route-target-field-cell {
  min-width: 0;
}
.route-target-field-label {
  display: none;
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
  margin-bottom: 4px;
}
.route-target-option {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 3px 0;
  line-height: 1.4;
  white-space: normal;
}
.route-target-option-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  border-radius: 4px;
  background: #f7f8fa;
  overflow: hidden;
}
.route-target-option-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.route-target-option-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: #f0f1f5;
  color: #666;
  font-size: 10px;
  font-weight: 600;
}
.route-target-option-main {
  flex: 1;
  min-width: 0;
}
.route-target-option-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.route-target-option-name {
  color: rgba(0, 0, 0, 0.85);
  font-weight: 500;
}
.route-target-option-tag {
  display: inline-flex;
  align-items: center;
  padding: 0 5px;
  border-radius: 2px;
  background: #f0f5ff;
  color: #2f54eb;
  font-size: 11px;
  line-height: 18px;
}
.route-target-option-context {
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
.route-target-option-meta {
  margin-top: 2px;
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
}
.route-target-option-status {
  margin-top: 2px;
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
}
.route-target-model-warning {
  margin-top: 6px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
}
.route-target-actions {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  min-height: 32px;
  padding-top: 1px;
}
.route-target-order-summary {
  padding: 9px 14px;
  border-top: 1px solid #f0f0f0;
  background: #fafafa;
  color: rgba(0, 0, 0, 0.6);
  font-size: 12px;
  line-height: 1.6;
  word-break: break-all;
}
@media (max-width: 1200px) {
  .routing-binding-labels {
    display: none;
  }
  .route-target-field-label {
    display: block;
  }
  .route-target-actions {
    align-self: end;
    padding-bottom: 2px;
  }
}
</style>
