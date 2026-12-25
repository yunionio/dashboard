<template>
  <div class="usage-card breakdown-card">
    <div class="usage-card-header">
      <div class="usage-card-title">{{ $t('aice.aiproxy.usage.composition') }}</div>
      <div class="breakdown-controls">
        <a-radio-group :value="dimension" size="small" buttonStyle="solid" @change="onDimensionChange">
          <a-radio-button
            v-for="item in dimensionOptions"
            :key="item.value"
            :value="item.value">{{ item.label }}</a-radio-button>
        </a-radio-group>
        <a-select :value="metric" size="small" style="width: 116px" @change="onMetricChange">
          <a-select-option
            v-for="item in metricOptions"
            :key="item.value"
            :value="item.value">{{ item.label }}</a-select-option>
        </a-select>
      </div>
    </div>
    <a-spin :spinning="loading">
      <div v-if="items.length" class="breakdown-table-wrap">
        <table class="breakdown-table">
          <thead>
            <tr>
              <th class="name-col" @click="sortBy('label')">
                {{ currentDimensionLabel }}
                <span class="sort-icon">{{ sortIndicator('label') }}</span>
              </th>
              <th class="num-col" @click="sortBy('request_count')">
                {{ $t('aice.aiproxy.usage.request_count_short') }}
                <span class="sort-icon">{{ sortIndicator('request_count') }}</span>
              </th>
              <th class="num-col" @click="sortBy('token_count')">
                {{ $t('aice.aiproxy.usage.token_count') }}
                <span class="sort-icon">{{ sortIndicator('token_count') }}</span>
              </th>
              <th class="num-col" @click="sortBy('success_rate')">
                {{ $t('aice.aiproxy.usage.success_rate_short') }}
                <span class="sort-icon">{{ sortIndicator('success_rate') }}</span>
              </th>
              <th class="share-col">{{ metricLabel }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in displayRows"
              :key="row.key"
              class="breakdown-row"
              :class="{ 'is-active': isActive(row), 'is-child': row.isChild }"
              @click="applyRow(row)">
              <td class="name-col">
                <span class="row-label" :title="row.label">
                  <span v-if="row.isChild" class="child-arrow">↳</span>{{ row.label }}
                </span>
              </td>
              <td class="num-col">{{ formatInt(row.request_count) }}</td>
              <td class="num-col">{{ formatCompact(row.token_count) }}</td>
              <td class="num-col">{{ formatRate(row.success_rate) }}</td>
              <td class="share-col">
                <div class="share-cell" :title="shareTitle(row)">
                  <div class="share-track">
                    <div
                      class="share-bar"
                      :style="{ width: shareWidth(row) + '%', background: shareColor(row) }" />
                  </div>
                  <span class="share-value">{{ metricValueText(row) }}</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="usage-empty">{{ $t('aice.aiproxy.usage.no_events') }}</div>
    </a-spin>
  </div>
</template>

<script>
import {
  USAGE_BREAKDOWN_DIMENSIONS,
  USAGE_METRIC_OPTIONS,
} from '../constants'
import { formatCompact, formatInt, formatProviderText, formatRate, formatShareRate, isUnattributedProvider, toNumber } from '../utils/usageFormat'

export default {
  name: 'AiproxyUsageBreakdownCard',
  props: {
    loading: {
      type: Boolean,
      default: false,
    },
    overviewData: {
      type: Object,
      default: () => ({}),
    },
    analysisData: {
      type: Object,
      default: () => ({}),
    },
    filters: {
      type: Object,
      default: () => ({}),
    },
    dimension: {
      type: String,
      default: 'provider',
    },
  },
  data () {
    return {
      metric: 'request_count',
      sortKey: 'request_count',
      sortDesc: true,
    }
  },
  computed: {
    dimensionOptions () {
      return USAGE_BREAKDOWN_DIMENSIONS.map(item => ({
        value: item.value,
        label: this.$t(item.labelKey),
      }))
    },
    metricOptions () {
      return USAGE_METRIC_OPTIONS.map(item => ({
        value: item.value === 'requests' ? 'request_count' : item.value === 'tokens' ? 'token_count' : 'success_rate',
        label: item.value === 'requests'
          ? this.$t('aice.aiproxy.usage.request_count_short')
          : item.value === 'tokens'
            ? this.$t('aice.aiproxy.usage.token_count')
            : this.$t('aice.aiproxy.usage.success_rate_short'),
      }))
    },
    currentDimensionLabel () {
      const found = USAGE_BREAKDOWN_DIMENSIONS.find(item => item.value === this.dimension)
      return found ? this.$t(found.labelKey) : ''
    },
    metricLabel () {
      const found = this.metricOptions.find(item => item.value === this.metric)
      return found ? found.label : ''
    },
    items () {
      if (this.dimension === 'provider') {
        return this.buildProviderItems()
      }
      let raw = []
      if (this.dimension === 'model') {
        raw = (this.analysisData && this.analysisData.model_composition) || []
      } else if (this.dimension === 'api_key') {
        raw = (this.analysisData && this.analysisData.api_key_composition) ||
          (this.overviewData && this.overviewData.api_key_composition) || []
      } else if (this.dimension === 'auth') {
        raw = (this.analysisData && this.analysisData.auth_files_composition) || []
      }
      return raw.map((row, idx) => this.normalizeRow(row, idx))
    },
    sortedItems () {
      return this.sortRows(this.items)
    },
    displayRows () {
      const rows = []
      this.sortedItems.forEach(row => {
        rows.push(row)
        if (row.children && row.children.length) {
          rows.push(...row.children)
        }
      })
      return rows
    },
    maxMetricValue () {
      if (this.metric === 'success_rate') return 1
      return this.sortedItems.reduce((max, row) => Math.max(max, toNumber(row[this.metric])), 0) || 1
    },
  },
  watch: {
    dimension () {
      this.sortKey = this.metric
      this.sortDesc = true
    },
    metric (value) {
      this.sortKey = value
      this.sortDesc = true
    },
  },
  methods: {
    formatInt,
    formatCompact,
    formatRate,
    onDimensionChange (e) {
      this.$emit('update:dimension', e.target.value)
    },
    onMetricChange (value) {
      this.metric = value
    },
    modelLabel (row, fallbackProviderName) {
      const model = row.model || row.name || row.id || '-'
      if (isUnattributedProvider(row)) {
        return `${this.$t('aice.aiproxy.usage.provider_unattributed')} / ${model}`
      }
      const provider = formatProviderText(row, this, fallbackProviderName || row.provider_name || row.provider || '')
      return provider && provider !== model ? `${provider} / ${model}` : model
    },
    modelFilters (row, fallbackProvider) {
      const filters = {}
      const provider = row.provider || fallbackProvider || ''
      const model = row.model || row.name || row.id || ''
      if (provider) filters.provider = provider
      if (model) filters.model = model
      return filters
    },
    normalizeRow (row, idx, options = {}) {
      const requests = toNumber(row.request_count)
      const success = toNumber(row.success_count)
      let label = row.label || row.name || row.id || '-'
      let filters = {}
      if (options.isChild || this.dimension === 'model') {
        label = this.modelLabel(row)
        filters = this.modelFilters(row)
      } else if (this.dimension === 'provider') {
        const provider = row.provider || row.id || label
        filters = provider ? { provider } : {}
        label = formatProviderText(row, this, row.provider_name || row.name || provider)
      } else if (this.dimension === 'api_key') {
        filters = { api_key_id: row.id || row.name || label }
      } else if (this.dimension === 'auth') {
        filters = { auth_index: row.id || label }
      }
      return {
        key: options.key || row.id || `${label}-${idx}`,
        label,
        isChild: !!options.isChild,
        filters,
        request_count: requests,
        success_count: success,
        failure_count: toNumber(row.failure_count),
        token_count: toNumber(row.token_count),
        input_tokens: toNumber(row.input_tokens),
        output_tokens: toNumber(row.output_tokens),
        success_rate: row.success_rate != null
          ? toNumber(row.success_rate)
          : (requests > 0 ? success / requests : 0),
        children: options.children || [],
      }
    },
    sortRows (rows) {
      const key = this.sortKey
      const desc = this.sortDesc ? -1 : 1
      return rows.map(row => {
        const children = this.sortRowsBy((row.children || []).map(child => ({ ...child, isChild: true })), key, desc)
        return { ...row, children }
      }).sort((a, b) => {
        if (key === 'label') return String(a.label || '').localeCompare(String(b.label || '')) * desc
        return (toNumber(a[key]) - toNumber(b[key])) * desc
      })
    },
    sortRowsBy (rows, key, desc) {
      return rows.sort((a, b) => {
        if (key === 'label') return String(a.label || '').localeCompare(String(b.label || '')) * desc
        return (toNumber(a[key]) - toNumber(b[key])) * desc
      })
    },
    buildProviderItems () {
      const analysisProviders = (this.analysisData && this.analysisData.ai_provider_composition) || []
      if (analysisProviders.length) {
        return analysisProviders.map((row, idx) => {
          const providerName = row.provider_name || row.name || row.provider || '-'
          const providerKey = row.provider || row.id || providerName
          const children = (row.children || []).map((child, childIdx) => {
            const childRow = {
              ...child,
              provider: child.provider || providerKey,
              provider_id: child.provider_id || row.provider_id || row.id,
              provider_name: child.provider_name || providerName,
              provider_deleted: child.provider_deleted != null ? child.provider_deleted : row.provider_deleted,
            }
            const modelLabel = this.modelLabel(childRow, providerName)
            return this.normalizeRow(childRow, childIdx, {
              key: `${row.id || providerKey}-${child.id || modelLabel}-${childIdx}`,
              isChild: true,
            })
          })
          return this.normalizeRow({
            ...row,
            provider: providerKey,
            provider_name: providerName,
            name: providerName,
            label: undefined,
          }, idx, { children })
        })
      }
      const health = (this.overviewData && this.overviewData.service_health) || []
      const map = {}
      health.forEach(row => {
        const filterValue = row.provider || row.provider_name || '-'
        if (!map[filterValue]) {
          map[filterValue] = {
            id: row.provider_id || filterValue,
            provider: filterValue,
            provider_id: row.provider_id || filterValue,
            provider_name: row.provider_name || row.provider || '-',
            provider_deleted: !!row.provider_deleted,
            name: row.provider_name || row.provider || '-',
            label: row.provider_name || row.provider || '-',
            request_count: 0,
            success_count: 0,
            failure_count: 0,
            token_count: 0,
            input_tokens: 0,
            output_tokens: 0,
            models: {},
          }
        }
        const item = map[filterValue]
        item.request_count += toNumber(row.request_count)
        item.success_count += toNumber(row.success_count)
        item.failure_count += toNumber(row.failure_count)
        item.token_count += toNumber(row.token_count)
        const model = row.model || 'unknown'
        if (!item.models[model]) {
          item.models[model] = {
            id: `${filterValue}-${model}`,
            name: model,
            model,
            provider: filterValue,
            provider_id: row.provider_id || filterValue,
            provider_name: row.provider_name || row.provider || filterValue,
            provider_deleted: !!row.provider_deleted,
            request_count: 0,
            success_count: 0,
            failure_count: 0,
            token_count: 0,
            input_tokens: 0,
            output_tokens: 0,
          }
        }
        const child = item.models[model]
        child.request_count += toNumber(row.request_count)
        child.success_count += toNumber(row.success_count)
        child.failure_count += toNumber(row.failure_count)
        child.token_count += toNumber(row.token_count)
      })
      const items = Object.keys(map).map(key => map[key])
      if (!items.length) return []
      return items.map((item, idx) => {
        const children = Object.keys(item.models).map(modelKey => item.models[modelKey]).map((child, childIdx) => {
          return this.normalizeRow(child, childIdx, {
            key: child.id,
            isChild: true,
          })
        })
        return this.normalizeRow(item, idx, { children })
      })
    },
    sortBy (key) {
      if (this.sortKey === key) {
        this.sortDesc = !this.sortDesc
      } else {
        this.sortKey = key
        this.sortDesc = key !== 'label'
      }
    },
    sortIndicator (key) {
      if (this.sortKey !== key) return ''
      return this.sortDesc ? '↓' : '↑'
    },
    childWithinShare (row) {
      if (!row || !row.isChild || this.metric === 'success_rate') return 0
      const parent = this.sortedItems.find(item => item.children && item.children.some(child => child.key === row.key))
      if (!parent) return 0
      const parentValue = toNumber(parent[this.metric])
      const value = toNumber(row[this.metric])
      return parentValue > 0 ? value / parentValue : 0
    },
    metricValueText (row) {
      if (this.metric === 'success_rate') return formatRate(row.success_rate)
      if (row.isChild) return formatShareRate(this.childWithinShare(row))
      if (this.metric === 'token_count') return formatCompact(row.token_count)
      return formatInt(row.request_count)
    },
    shareTitle (row) {
      if (row.isChild && this.metric !== 'success_rate') {
        const count = this.metric === 'token_count' ? formatCompact(row.token_count) : formatInt(row.request_count)
        return `${count} · ${this.$t('aice.aiproxy.usage.share_in_provider')} ${formatShareRate(this.childWithinShare(row))}`
      }
      if (this.metric === 'token_count') return formatInt(row.token_count)
      if (this.metric === 'request_count') return formatInt(row.request_count)
      return formatRate(row.success_rate)
    },
    shareWidth (row) {
      if (this.metric === 'success_rate') {
        return Math.max(0, Math.min(100, toNumber(row.success_rate) * 100))
      }
      if (row.isChild) {
        return Math.max(0, Math.min(100, this.childWithinShare(row) * 100))
      }
      const value = toNumber(row[this.metric])
      return Math.max(0, Math.min(100, (value / this.maxMetricValue) * 100))
    },
    shareColor (row) {
      if (this.metric === 'success_rate') {
        return row.success_rate >= 0.99 ? '#52C41A' : row.success_rate >= 0.9 ? '#FAAD14' : '#FF4D4F'
      }
      return row.isChild ? '#69C0FF' : '#1890FF'
    },
    isActive (row) {
      const filters = row.filters || {}
      const keys = Object.keys(filters)
      if (!keys.length) return false
      return keys.every(key => this.filters[key] === filters[key])
    },
    applyRow (row) {
      const filters = row.filters || {}
      if (!Object.keys(filters).length) return
      this.$emit('apply-filter', { filters })
    },
  },
}
</script>

<style lang="less" scoped>
.usage-card {
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  padding: 12px 16px;
  margin-bottom: 12px;
  min-width: 0;
}
.usage-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}
.usage-card-title {
  font-size: 14px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.85);
}
.breakdown-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.breakdown-table-wrap {
  max-height: 360px;
  overflow: auto;
}
.breakdown-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  th, td {
    padding: 8px 6px;
    border-bottom: 1px solid #f0f0f0;
    text-align: left;
    white-space: nowrap;
  }
  th {
    color: rgba(0, 0, 0, 0.65);
    font-weight: 500;
    cursor: pointer;
    user-select: none;
    position: sticky;
    top: 0;
    background: #fff;
    z-index: 1;
  }
  .num-col {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .name-col {
    max-width: 180px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .breakdown-row.is-child {
  background: #fafafa;
  .row-label {
    position: relative;
    color: rgba(0, 0, 0, 0.65);
    padding-left: 10px;
  }
  .child-arrow {
    position: absolute;
    left: 0;
    color: rgba(0, 0, 0, 0.35);
    padding-left: 0;
  }
}
.share-col {
    width: 170px;
  }
}
.sort-icon {
  color: #1890FF;
  margin-left: 2px;
}
.breakdown-row {
  cursor: pointer;
  transition: background-color 0.2s;
  &:hover {
    background: #fafafa;
  }
  &.is-active {
    background: #e6f7ff;
  }
}
.row-label {
  display: inline-block;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  vertical-align: bottom;
}
.share-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.share-track {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: #f0f0f0;
  overflow: hidden;
}
.share-bar {
  height: 100%;
  border-radius: 3px;
}
.share-value {
  width: 48px;
  text-align: right;
  color: rgba(0, 0, 0, 0.65);
  font-variant-numeric: tabular-nums;
}
.usage-empty {
  min-height: 180px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(0, 0, 0, 0.45);
}
</style>
