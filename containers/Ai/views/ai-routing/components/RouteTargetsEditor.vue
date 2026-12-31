<template>
  <div class="route-targets-editor">
    <div class="route-targets-table">
      <div class="routing-binding-labels">
        <span>{{ $t('aice.aiproxy.route_target_provider_type') }}</span>
        <span>{{ $t('aice.aiproxy.provider') }}</span>
        <span>{{ $t('aice.aiproxy.model') }}</span>
        <span :title="$t('aice.aiproxy.target_priority')">{{ $t('aice.aiproxy.target_priority_short') }}</span>
        <span :title="$t('aice.aiproxy.target_weight')">{{ $t('aice.aiproxy.target_weight_short') }}</span>
        <span class="route-target-actions-col" />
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
          :dropdown-match-select-width="false"
          dropdown-class-name="route-target-select-dropdown"
          :placeholder="$t('aice.aiproxy.route_target_provider_type_placeholder')"
          class="route-target-select"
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
          :dropdown-match-select-width="false"
          dropdown-class-name="route-target-select-dropdown"
          :disabled="!rowProviderKind(item)"
          :placeholder="$t('aice.aiproxy.route_target_provider_placeholder')"
          class="route-target-select"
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
          :dropdown-match-select-width="false"
          dropdown-class-name="route-target-select-dropdown"
          :disabled="!rowProviderId(item)"
          :placeholder="modelPlaceholder(item)"
          class="route-target-select"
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
          v-if="normalizedTargets.length > 1"
          shape="circle"
          icon="minus"
          size="small"
          class="route-target-remove-btn"
          :title="$t('table.action.delete')"
          @click="removeTarget(index)" />
      </div>
      </div>
      </div>
      <div class="route-targets-editor-footer">
        <div :class="appendBtnWrapClass">
          <a-tooltip :title="appendBtnTooltip">
            <a-button
              type="dashed"
              class="route-target-append-btn"
              :block="appendButtonBlock"
              :disabled="appendDisabled"
              @click="appendTarget">
              <a-icon type="plus" class="mr-1" />
              {{ $t('aice.aiproxy.add_model_binding') }}
            </a-button>
          </a-tooltip>
        </div>
        <div class="route-target-meta">
          <div class="route-target-meta-hint">
            <a-icon type="info-circle" class="route-target-meta-icon" />
            <span>{{ $t('aice.aiproxy.route_targets_priority_weight_hint') }}</span>
          </div>
          <div class="route-target-meta-order">
            {{ $t('aice.aiproxy.route_targets_order_summary', [orderSummary]) }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { aiModelCategoryI18nKey, normalizeAiModelCategory } from '@Ai/constants/aiModelCategory'
import { formatContextWindow } from '@Ai/utils/aiproxyFormat'
import { getModelIcon, getModelIconLabel } from '@Ai/utils/index'
import {
  ROUTE_TARGET_SOURCE,
  formatRouteTargetsOrderSummary,
  routeModelReasonLabelKey,
} from '@Ai/utils/aiproxyRouteCreate'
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
    appendButtonBlock: {
      type: Boolean,
      default: false,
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
    appendDisabled () {
      return this.normalizedTargets.length >= this.maxTargets
    },
    appendBtnTooltip () {
      return this.appendDisabled ? this.$t('aice.aiproxy.models_too_many') : ''
    },
    appendBtnWrapClass () {
      return [
        'route-target-append-btn-wrap',
        { 'route-target-append-btn-wrap--block': this.appendButtonBlock },
      ]
    },
    orderSummary () {
      return formatRouteTargetsOrderSummary(this.normalizedTargets, (item) => {
        const model = this.modelById(item.ai_model_id)
        return (model && (model.model_key || model.name)) || item.ai_model_id || '-'
      })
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
    appendTarget () {
      const index = this.normalizedTargets.length - 1
      if (index >= 0) {
        this.addTargetAfter(index)
        return
      }
      this.emitTargets([this.blankTarget()])
    },
    removeTarget (index) {
      const next = this.normalizedTargets.filter((_, idx) => idx !== index)
      this.emitTargets(next)
    },
  },
}
</script>

<style lang="less" scoped>
.route-targets-table {
  margin-bottom: 0;
}
.route-targets-editor-footer {
  margin-top: 4px;
  padding-top: 4px;
}
.route-target-meta {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 4px;
  background: #fafafa;
  border: 1px solid #f0f0f0;
}
.route-target-meta-hint {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  color: rgba(0, 0, 0, 0.65);
  font-size: 12px;
  line-height: 1.6;
}
.route-target-meta-icon {
  flex-shrink: 0;
  margin-top: 3px;
  color: #1890ff;
  font-size: 13px;
}
.route-target-meta-order {
  margin-top: 6px;
  padding-left: 21px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  line-height: 1.5;
  word-break: break-word;
}
.routing-binding-labels {
  display: grid;
  grid-template-columns: minmax(120px, 0.55fr) minmax(160px, 1fr) minmax(200px, 1.3fr) 92px 88px 40px;
  gap: 12px;
  padding: 0;
  margin-bottom: 2px;
  font-size: 12px;
  line-height: 1.25;
  color: rgba(0, 0, 0, 0.45);
}
.route-targets-table-body {
  margin-top: 0;
}
.route-target-actions-col {
  width: 40px;
}
.route-target-card {
  display: grid;
  grid-template-columns: minmax(120px, 0.55fr) minmax(160px, 1fr) minmax(200px, 1.3fr) 92px 88px 40px;
  gap: 12px;
  align-items: start;
  padding: 0 0 10px;
  margin-bottom: 10px;
  &:last-child {
    margin-bottom: 0;
    padding-bottom: 0;
  }
}
.route-target-field-cell {
  min-width: 0;
}
.route-target-field-label {
  display: none;
  font-size: 12px;
  line-height: 1.25;
  color: rgba(0, 0, 0, 0.45);
  margin-bottom: 2px;
}
.route-target-field-cell ::v-deep .ant-select,
.route-target-field-cell ::v-deep .ant-input-number {
  margin-top: 0;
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
  min-height: 32px;
  padding-top: 1px;
}
.route-target-append-btn-wrap {
  display: inline-block;
  margin-top: 8px;
}
.route-target-append-btn-wrap--block {
  display: block;
  width: 100%;
}
.route-target-append-btn-wrap--block ::v-deep .ant-tooltip-open {
  display: block;
  width: 100%;
}
.route-target-append-btn-wrap--block .route-target-append-btn {
  min-width: 0;
  width: 100%;
}
.route-target-append-btn {
  min-width: 160px;
  width: auto;
}
@media (max-width: 1200px) {
  .routing-binding-labels {
    display: none;
  }
  .route-target-field-label {
    display: block;
    margin-bottom: 4px;
    font-weight: 500;
    color: rgba(0, 0, 0, 0.65);
  }
  .route-target-card {
    grid-template-columns: 1fr 1fr;
    gap: 12px 16px;
    padding: 0 0 10px;
  }
  .route-target-model-cell {
    grid-column: 1 / -1;
  }
  .route-target-provider-type-cell,
  .route-target-provider-cell {
    min-width: 0;
  }
  .route-target-actions {
    grid-column: 2;
    justify-self: end;
    align-self: end;
    padding-bottom: 0;
  }
  .route-target-field-cell:not(.route-target-model-cell):not(.route-target-provider-type-cell):not(.route-target-provider-cell) {
    min-width: 0;
  }
}

@media (max-width: 576px) {
  .route-target-card {
    grid-template-columns: 1fr;
  }
  .route-target-model-cell,
  .route-target-actions {
    grid-column: auto;
  }
  .route-target-actions {
    justify-self: start;
  }
  .route-target-meta-order {
    padding-left: 0;
  }
}

/* 下拉层挂到 body，需非 scoped */
</style>

<style lang="less">
.route-target-select-dropdown.ant-select-dropdown {
  width: auto !important;
  min-width: 220px;
  max-width: min(640px, calc(100vw - 32px));
}
.route-target-select-dropdown .ant-select-dropdown-menu-item {
  height: auto;
  min-height: 32px;
  overflow: visible;
  white-space: normal;
  line-height: 1.4;
  padding: 8px 12px;
}
.route-target-select-dropdown .route-target-option {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  max-width: none;
  white-space: normal;
}
.route-target-select-dropdown .route-target-option-main {
  flex: 1;
  min-width: 0;
  max-width: none;
}
.route-target-select-dropdown .route-target-option-name,
.route-target-select-dropdown .route-target-option-meta,
.route-target-select-dropdown .route-target-option-head {
  white-space: normal;
  word-break: break-word;
}
</style>
