<template>
  <div class="bucket-composition">
    <div class="comp-header">
      <div class="comp-title-wrap">
        <div class="comp-title">{{ $t('aice.aiproxy.usage.select_period_composition') }}</div>
        <div v-if="bucket" class="comp-range">{{ bucket.rangeLabel }}</div>
      </div>
    </div>
    <a-spin :spinning="loading">
      <a-alert
        v-if="error"
        type="error"
        show-icon
        :message="error" />
      <div v-else-if="bucket && displayItems.length" class="composition-body">
        <div class="donut-chart-wrap">
          <e-chart
            :key="chartKey"
            :dom-id="domId"
            :options="chartOptions"
            :autoresize="true"
            :ignore-auto-label-style="true"
            :chart-style="chartStyle"
            @click="onChartClick" />
          <div class="donut-center">
            <div class="donut-center-value">{{ totalText }}</div>
            <div class="donut-center-label">{{ $t('aice.aiproxy.usage.token_count') }}</div>
          </div>
        </div>
        <div class="comp-list">
          <template v-for="item in displayItems">
            <div
              :key="item.key"
              class="comp-row"
              :class="{ 'is-clickable': !!item.filters }"
              :title="item.title || item.label"
              @click="applyRow(item)">
              <div class="comp-row-main">
                <span class="comp-label comp-label-with-dot">
                  <i class="comp-dot" :style="{ background: item.color }" />
                  {{ item.label }}
                </span>
                <span class="comp-value">{{ formatCompact(item.token_count) }} · {{ formatShareRate(item.share) }}</span>
              </div>
              <div class="comp-track">
                <div class="comp-bar" :style="{ width: (item.share * 100).toFixed(2) + '%', background: item.color }" />
              </div>
            </div>
            <div
              v-for="child in item.children"
              :key="child.key"
              class="comp-row comp-row-child"
              :class="{ 'is-clickable': !!child.filters }"
              :title="child.title || child.label"
              @click="applyRow(child)">
              <div class="comp-row-main">
                <span class="comp-label comp-child-label">{{ child.label }}</span>
                <span class="comp-value">{{ formatCompact(child.token_count) }} · {{ formatShareRate(child.share) }}</span>
              </div>
              <div class="comp-track">
                <div class="comp-bar comp-bar-child" :style="{ width: (child.share * 100).toFixed(2) + '%' }" />
              </div>
            </div>
          </template>
        </div>
      </div>
      <div v-else class="usage-empty">
        {{ bucket ? $t('aice.aiproxy.usage.no_events') : $t('aice.aiproxy.usage.select_bar_hint') }}
      </div>
    </a-spin>
  </div>
</template>

<script>
import 'echarts/lib/chart/pie'
import 'echarts/lib/component/tooltip'
import EChart from '@/components/EChart'
import { formatCompact, formatProviderText, formatShareRate, isUnattributedProvider, toNumber } from '../utils/usageFormat'
import { OTHER_COLOR, colorForIndex } from '../utils/usageColors'

const TOP_ITEM_LIMIT = 6

function escapeHtml (value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]))
}

const DIMENSIONS = [
  { value: 'provider', labelKey: 'aice.aiproxy.usage.provider', dataKey: 'ai_provider_composition' },
  { value: 'model', labelKey: 'aice.aiproxy.usage.model', dataKey: 'model_composition' },
  { value: 'api_key', labelKey: 'aice.aiproxy.usage.api_key', dataKey: 'api_key_composition' },
]

function compositionLabel (item, dimension, vm) {
  if (dimension !== 'model') {
    if (isUnattributedProvider(item)) return vm.$t('aice.aiproxy.usage.provider_unattributed')
    let label = item.label || item.name || item.provider || item.id || '-'
    if (item.provider_deleted && !label.includes(`(${vm.$t('aice.aiproxy.usage.provider_deleted')})`)) {
      label = `${label} (${vm.$t('aice.aiproxy.usage.provider_deleted')})`
    }
    return label
  }
  const model = item.model || item.name || item.id || '-'
  if (isUnattributedProvider(item)) {
    return `${vm.$t('aice.aiproxy.usage.provider_unattributed')} / ${model}`
  }
  const provider = formatProviderText(item, vm)
  return provider && provider !== model ? `${provider} / ${model}` : model
}

function modelFilter (item, fallbackProvider) {
  const filters = {}
  const provider = item.provider || fallbackProvider || ''
  const model = item.model || item.name || item.id || ''
  if (provider) filters.provider = provider
  if (model) filters.model = model
  return filters
}

export default {
  name: 'AiproxyUsageBucketComposition',
  components: { EChart },
  props: {
    loading: {
      type: Boolean,
      default: false,
    },
    error: {
      type: String,
      default: '',
    },
    bucket: {
      type: Object,
      default: null,
    },
    data: {
      type: Object,
      default: null,
    },
    providerKeyMap: {
      type: Object,
      default: () => ({}),
    },
    dimension: {
      type: String,
      default: 'provider',
    },
    categoryColors: {
      type: Object,
      default: () => ({}),
    },
  },
  data () {
    return {
      domId: `aiproxy-composition-donut-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
      chartStyle: {
        width: '100%',
        height: '190px',
      },
    }
  },
  computed: {
    items () {
      if (!this.data) return []
      const conf = DIMENSIONS.find(item => item.value === this.dimension)
      if (!conf) return []
      const raw = this.data[conf.dataKey] || []
      const total = raw.reduce((sum, item) => sum + toNumber(item.token_count), 0) ||
        toNumber(this.data.summary && this.data.summary.token_count)
      return raw
        .map((item, idx) => {
          const tokenCount = toNumber(item.token_count)
          const label = compositionLabel(item, this.dimension, this)
          const providerKey = item.provider ||
            this.providerKeyMap[item.provider_name || item.name || item.label] ||
            this.providerKeyMap[item.id] || ''
          let filters = null
          if (this.dimension === 'provider') {
            if (providerKey) filters = { provider: providerKey }
          } else if (this.dimension === 'model') {
            const patch = modelFilter(item, providerKey)
            if (Object.keys(patch).length) filters = patch
          } else {
            filters = { api_key_id: item.id || item.name || label }
          }
          const children = this.dimension === 'provider'
            ? (item.children || [])
              .map((child, childIdx) => {
                const childTokens = toNumber(child.token_count)
                const childLabel = child.name || child.model || child.label || child.id || '-'
                const childProvider = child.provider || providerKey
                const childFilters = modelFilter(child, childProvider)
                return {
                  key: `${item.id || label}-${child.id || childLabel}-${childIdx}`,
                  label: childLabel,
                  title: `${compositionLabel(child, 'model', this)} · ${this.$t('aice.aiproxy.usage.share_in_provider')}`,
                  token_count: childTokens,
                  request_count: toNumber(child.request_count),
                  share: tokenCount > 0 ? childTokens / tokenCount : 0,
                  filters: Object.keys(childFilters).length ? childFilters : null,
                }
              })
              .filter(child => child.token_count > 0)
              .sort((a, b) => b.token_count - a.token_count)
            : []
          return {
            key: item.id || `${label}-${idx}`,
            label,
            title: label,
            token_count: tokenCount,
            request_count: toNumber(item.request_count),
            share: total > 0 ? tokenCount / total : 0,
            filters,
            children,
          }
        })
        .filter(item => item.token_count > 0)
        .sort((a, b) => b.token_count - a.token_count)
    },
    displayItems () {
      const list = this.items
      if (!list.length) return []
      const top = list.slice(0, TOP_ITEM_LIMIT).map((item, index) => ({
        ...item,
        color: this.categoryColors[item.key] || colorForIndex(index),
      }))
      const rest = list.slice(TOP_ITEM_LIMIT)
      if (rest.length) {
        top.push({
          key: '__other__',
          label: this.$t('aice.aiproxy.usage.other'),
          title: this.$t('aice.aiproxy.usage.other'),
          token_count: rest.reduce((sum, item) => sum + item.token_count, 0),
          share: rest.reduce((sum, item) => sum + item.share, 0),
          filters: null,
          children: [],
          isOther: true,
          color: OTHER_COLOR,
        })
      }
      return top
    },
    totalTokens () {
      return this.displayItems.reduce((sum, item) => sum + toNumber(item.token_count), 0)
    },
    totalText () {
      return formatCompact(this.totalTokens)
    },
    chartKey () {
      return `${this.dimension}-${this.displayItems.map(item => `${item.key}:${item.token_count}`).join(',')}`
    },
    chartOptions () {
      const items = this.displayItems
      return {
        animation: false,
        tooltip: {
          trigger: 'item',
          formatter: params => {
            const item = items[params.dataIndex]
            if (!item) return ''
            return [
              `<div style="font-weight:600;margin-bottom:4px">${escapeHtml(item.label)}</div>`,
              `${formatCompact(item.token_count)} · ${formatShareRate(item.share)}`,
              `${this.$t('aice.aiproxy.usage.request_count_short')}: ${formatCompact(item.request_count || 0)}`,
            ].join('<br/>')
          },
        },
        series: [{
          type: 'pie',
          radius: ['58%', '78%'],
          center: ['50%', '50%'],
          avoidLabelOverlap: false,
          label: { show: false },
          labelLine: { show: false },
          emphasis: {
            scale: false,
            itemStyle: {
              shadowBlur: 8,
              shadowColor: 'rgba(0, 0, 0, 0.18)',
            },
          },
          itemStyle: {
            borderColor: '#fff',
            borderWidth: 1,
          },
          data: items.map(item => ({
            name: item.label,
            value: item.token_count,
            key: item.key,
            itemStyle: { color: item.color },
          })),
        }],
      }
    },
  },
  methods: {
    formatCompact,
    formatShareRate,
    applyRow (item) {
      if (!item || item.isOther || !item.filters) return
      this.$emit('apply-filter', { filters: item.filters })
    },
    onChartClick (params) {
      if (!params) return
      const key = params.data && params.data.key
      const item = key
        ? this.displayItems.find(row => row.key === key)
        : this.displayItems[params.dataIndex]
      if (item) this.applyRow(item)
    },
  },
}
</script>

<style lang="less" scoped>
.bucket-composition {
  min-width: 0;
}
.comp-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.comp-title {
  font-size: 13px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.85);
}
.comp-range {
  margin-top: 2px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
.composition-body {
  min-width: 0;
}
.donut-chart-wrap {
  position: relative;
  width: 100%;
  height: 190px;
  margin-bottom: 4px;
}
.donut-center {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  pointer-events: none;
  max-width: 92px;
}
.donut-center-value {
  color: rgba(0, 0, 0, 0.85);
  font-size: 16px;
  line-height: 22px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.donut-center-label {
  margin-top: 2px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 11px;
  white-space: nowrap;
}
.comp-list {
  max-height: 220px;
  overflow: auto;
  padding-right: 4px;
}
.comp-label-with-dot {
  display: inline-flex;
  align-items: center;
}
.comp-dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  margin-right: 6px;
  flex-shrink: 0;
  display: inline-block;
}
.comp-bar-child {
  background: #69C0FF;
}
.comp-row {
  padding: 6px 0;
  border-bottom: 1px solid #f5f5f5;
  &.is-clickable {
    cursor: pointer;
    &:hover .comp-label {
      color: #1890FF;
    }
  }
}
.comp-row-main {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 4px;
}
.comp-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgba(0, 0, 0, 0.75);
}
.comp-value {
  white-space: nowrap;
  color: rgba(0, 0, 0, 0.65);
  font-variant-numeric: tabular-nums;
}
.comp-track {
  height: 5px;
  background: #f0f0f0;
  border-radius: 3px;
  overflow: hidden;
}
.comp-bar {
  height: 100%;
  background: #1890FF;
  border-radius: 3px;
}
.comp-row-child {
  margin-left: 12px;
  padding: 4px 0;
  border-bottom: 1px dashed #f5f5f5;
  .comp-label {
    color: rgba(0, 0, 0, 0.6);
  }
  .comp-track {
    height: 4px;
  }
}
.comp-child-label {
  padding-left: 10px;
  position: relative;
  &::before {
    content: '↳';
    position: absolute;
    left: 0;
    color: rgba(0, 0, 0, 0.35);
  }
}
.comp-bar-child {
  background: #69c0ff;
}
.usage-empty {
  min-height: 240px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
</style>
