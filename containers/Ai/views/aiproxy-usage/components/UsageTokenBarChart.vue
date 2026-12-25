<template>
  <div class="token-bar-chart">
    <div class="bar-header">
      <div class="bar-hint">{{ $t('aice.aiproxy.usage.select_bar_hint') }}</div>
      <a-radio-group :value="dimension" size="small" buttonStyle="solid" @change="onDimensionChange">
        <a-radio-button
          v-for="item in dimensionOptions"
          :key="item.value"
          :value="item.value">{{ item.label }}</a-radio-button>
      </a-radio-group>
    </div>
    <div v-if="breakdownError" class="bar-warning">{{ $t('aice.aiproxy.usage.breakdown_load_failed') }}</div>
    <div v-if="stackedData && stackedData.categoryTotals.length" class="stack-legend">
      <span
        v-for="item in stackedData.categoryTotals"
        :key="item.key"
        class="stack-legend-item"
        :title="legendTooltip(item)">
        <i class="stack-legend-dot" :style="{ background: item.color }" />
        <span class="stack-legend-label">{{ item.label }}</span>
        <span class="stack-legend-share">{{ formatShareRate(item.share) }}</span>
      </span>
    </div>
    <a-spin :spinning="loading || breakdownLoading">
      <div v-if="hasData" class="bar-chart-wrap">
        <e-chart
          :key="chartKey"
          :dom-id="domId"
          :options="chartOptions"
          :autoresize="true"
          :ignore-auto-label-style="true"
          :chart-style="chartStyle"
          @click="onChartClick" />
      </div>
      <div v-else class="usage-empty">{{ $t('aice.aiproxy.usage.no_events') }}</div>
    </a-spin>
  </div>
</template>

<script>
import 'echarts/lib/chart/bar'
import 'echarts/lib/component/grid'
import 'echarts/lib/component/tooltip'
import 'echarts/lib/component/axisPointer'
import moment from 'moment'
import EChart from '@/components/EChart'
import { USAGE_TOKEN_DIMENSIONS } from '../constants'
import { formatCompact, formatInt, formatProviderText, formatShareRate, isUnattributedProvider, toNumber } from '../utils/usageFormat'
import { OTHER_COLOR, colorForIndex } from '../utils/usageColors'

const TOP_CATEGORY_LIMIT = 6
const OTHER_CATEGORY_KEY = '__other__'

function escapeHtml (value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]))
}

export default {
  name: 'AiproxyUsageTokenBarChart',
  components: { EChart },
  props: {
    loading: {
      type: Boolean,
      default: false,
    },
    buckets: {
      type: Array,
      default: () => [],
    },
    selectedKey: {
      type: String,
      default: '',
    },
    breakdown: {
      type: Object,
      default: null,
    },
    breakdownLoading: {
      type: Boolean,
      default: false,
    },
    breakdownError: {
      type: String,
      default: '',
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
      domId: `aiproxy-token-bar-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
      chartStyle: {
        width: '100%',
        height: '330px',
      },
    }
  },
  computed: {
    dimensionOptions () {
      return USAGE_TOKEN_DIMENSIONS.map(item => ({
        value: item.value,
        label: this.$t(item.labelKey),
      }))
    },
    bucketByKey () {
      const map = {}
      this.buckets.forEach(bucket => {
        map[bucket.key] = bucket
      })
      return map
    },
    hasData () {
      return this.buckets.some(bucket => (Number(bucket.token_count) || 0) > 0)
    },
    selectedIndex () {
      return this.buckets.findIndex(bucket => bucket.key === this.selectedKey)
    },
    stackedData () {
      const breakdownBuckets = (this.breakdown && Array.isArray(this.breakdown.buckets)) ? this.breakdown.buckets : []
      if (!breakdownBuckets.length || !this.buckets.length) return null
      const totals = {}
      const labels = {}
      const perBucket = {}
      const perBucketItems = {}
      const childTotals = {}
      breakdownBuckets.forEach(bucket => {
        const bkey = String(moment(bucket.timestamp).valueOf())
        const map = {}
        const rawMap = {}
        ;(bucket.items || []).forEach(item => {
          const id = item.id || item.name || 'unknown'
          const tokenCount = toNumber(item.token_count)
          if (!labels[id]) labels[id] = this.itemLabel(item)
          totals[id] = (totals[id] || 0) + tokenCount
          map[id] = (map[id] || 0) + tokenCount
          rawMap[id] = item
          const childMap = childTotals[id] || (childTotals[id] = {})
          ;(item.children || []).forEach(child => {
            const childId = child.id || child.model || child.name || 'unknown'
            const childLabel = child.name || child.model || child.label || childId
            if (!childMap[childId]) childMap[childId] = { label: childLabel, total: 0 }
            childMap[childId].total += toNumber(child.token_count)
          })
        })
        perBucket[bkey] = map
        perBucketItems[bkey] = rawMap
      })
      const matched = this.buckets.some(bucket => perBucket[bucket.key] !== undefined)
      if (!matched) return null

      const sortedIds = Object.keys(totals).sort((a, b) => totals[b] - totals[a])
      const topIds = sortedIds.slice(0, TOP_CATEGORY_LIMIT)
      const topSet = new Set(topIds)
      const hasOther = sortedIds.length > topIds.length
      const categories = topIds.map((id, index) => ({
        key: id,
        label: labels[id],
        color: this.categoryColors[id] || colorForIndex(index),
      }))
      if (hasOther) {
        categories.push({
          key: OTHER_CATEGORY_KEY,
          label: this.$t('aice.aiproxy.usage.other'),
          color: OTHER_COLOR,
        })
      }

      const seriesValues = categories.map(() => [])
      this.buckets.forEach(bucket => {
        const itemMap = perBucket[bucket.key] || {}
        let otherValue = 0
        sortedIds.forEach(id => {
          if (topSet.has(id)) return
          otherValue += toNumber(itemMap[id])
        })
        categories.forEach((category, index) => {
          const value = category.key === OTHER_CATEGORY_KEY
            ? otherValue
            : toNumber(itemMap[category.key])
          seriesValues[index].push(value)
        })
      })
      // Derive the denominator from the same breakdown series used for the
      // numerators so legend shares always add up to 100%.
      const stackedTotalAll = seriesValues.reduce(
        (all, values) => all + values.reduce((sum, value) => sum + value, 0),
        0,
      )
      const categoryTotals = categories.map((category, index) => {
        const total = seriesValues[index].reduce((sum, value) => sum + value, 0)
        const children = Object.keys(childTotals[category.key] || {})
          .map(childId => {
            const child = childTotals[category.key][childId]
            return {
              key: childId,
              label: child.label,
              total: child.total,
              share: total > 0 ? child.total / total : 0,
            }
          })
          .filter(child => child.total > 0)
          .sort((a, b) => b.total - a.total)
        return {
          ...category,
          total,
          share: stackedTotalAll > 0 ? total / stackedTotalAll : 0,
          children,
        }
      })
      return { categories, seriesValues, categoryTotals, perBucketItems }
    },
    chartKey () {
      return `${this.dimension}-${this.stackedData ? 'stack' : 'plain'}-${this.buckets.length}`
    },
    chartOptions () {
      const buckets = this.buckets
      const selectedIndex = this.selectedIndex
      const labels = buckets.map(bucket => bucket.key)
      const labelMap = {}
      buckets.forEach(bucket => {
        labelMap[bucket.key] = bucket.label
      })
      const interval = buckets.length > 12 ? Math.max(0, Math.ceil(buckets.length / 12) - 1) : 0
      const rotate = buckets.length > 12 ? 30 : 0
      const isStacked = !!this.stackedData && this.stackedData.categories.length > 0
      const series = isStacked
        ? this.stackedData.categories.map((category, catIndex) => ({
          name: category.label,
          type: 'bar',
          stack: 'token',
          barMaxWidth: 28,
          cursor: 'pointer',
          itemStyle: {
            color: category.color,
            borderColor: 'transparent',
            borderWidth: 0,
          },
          emphasis: {
            focus: 'series',
            itemStyle: { opacity: 0.85 },
          },
          data: buckets.map((bucket, index) => ({
            value: toNumber(this.stackedData.seriesValues[catIndex][index]),
            itemStyle: index === selectedIndex
              ? { borderColor: '#1890FF', borderWidth: 1 }
              : {},
          })),
        }))
        : [
          {
            name: this.$t('aice.aiproxy.usage.token_count'),
            type: 'bar',
            barMaxWidth: 28,
            cursor: 'pointer',
            data: buckets.map((bucket, index) => ({
              value: toNumber(bucket.token_count),
              itemStyle: {
                color: index === selectedIndex ? '#1890FF' : '#91D5FF',
                borderColor: index === selectedIndex ? '#1890FF' : 'transparent',
                borderWidth: index === selectedIndex ? 1 : 0,
              },
            })),
            emphasis: { itemStyle: { color: '#40A9FF' } },
          },
        ]
      return {
        animation: false,
        grid: { left: 60, right: 16, top: 12, bottom: rotate ? 54 : 38 },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: params => {
            const item = Array.isArray(params) ? params[0] : params
            if (!item) return ''
            const index = item.dataIndex
            const bucket = buckets[index]
            if (!bucket) return ''
            const lines = [`<div style="font-weight:600;margin-bottom:4px">${escapeHtml(bucket.tooltipLabel)}</div>`]
            if (isStacked) {
              const stackedRows = this.stackedData.categories.map((category, catIndex) => ({
                id: category.key,
                label: category.label,
                color: category.color,
                value: toNumber(this.stackedData.seriesValues[catIndex][index]),
              }))
              const total = stackedRows.reduce((sum, row) => sum + row.value, 0)
              lines.push(`${this.$t('aice.aiproxy.usage.token_count')}: ${formatInt(total)}`)
              const rows = stackedRows
                .filter(row => row.value > 0)
                .sort((a, b) => b.value - a.value)
              const bucketRaw = this.stackedData.perBucketItems[bucket.key] || {}
              rows.forEach(row => {
                const share = total > 0 ? row.value / total : 0
                lines.push(`<span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${row.color};margin-right:6px"></span>${escapeHtml(row.label)}: ${formatInt(row.value)} (${formatShareRate(share)})`)
                if (this.dimension !== 'provider') return
                const raw = bucketRaw[row.id]
                const children = ((raw && raw.children) || [])
                  .filter(child => toNumber(child.token_count) > 0)
                  .sort((a, b) => toNumber(b.token_count) - toNumber(a.token_count))
                children.slice(0, 3).forEach(child => {
                  const childValue = toNumber(child.token_count)
                  const childShare = row.value > 0 ? childValue / row.value : 0
                  const childLabel = child.name || child.model || child.label || child.id
                  lines.push(`<span style="padding-left:14px;opacity:0.85">↳ ${escapeHtml(childLabel)}: ${formatInt(childValue)} (${formatShareRate(childShare)})</span>`)
                })
                if (children.length > 3) {
                  lines.push(`<span style="padding-left:14px;opacity:0.6">↳ +${children.length - 3}</span>`)
                }
              })
            } else {
              lines.push(`${this.$t('aice.aiproxy.usage.token_count')}: ${formatInt(bucket.token_count)}`)
              lines.push(`${this.$t('aice.aiproxy.usage.input_token_short')}: ${formatInt(bucket.input_tokens)}`)
              lines.push(`${this.$t('aice.aiproxy.usage.output_token_short')}: ${formatInt(bucket.output_tokens)}`)
            }
            return lines.join('<br/>')
          },
        },
        xAxis: {
          type: 'category',
          data: labels,
          axisTick: { alignWithLabel: true },
          axisLine: { lineStyle: { color: '#e8e8e8' } },
          axisLabel: {
            color: '#8c8c8c',
            fontSize: 11,
            interval,
            rotate,
            formatter: value => labelMap[value] || value,
          },
        },
        yAxis: {
          type: 'value',
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: '#8c8c8c',
            fontSize: 11,
            formatter: value => formatCompact(value),
          },
          splitLine: { lineStyle: { color: '#f0f0f0' } },
        },
        series,
      }
    },
  },
  methods: {
    formatShareRate,
    itemLabel (item) {
      if (!item) return '-'
      if (item.model) {
        const model = item.model || item.name || item.id || '-'
        if (isUnattributedProvider(item)) {
          return `${this.$t('aice.aiproxy.usage.provider_unattributed')} / ${model}`
        }
        const provider = formatProviderText(item, this, item.provider_name || '')
        return provider && provider !== model && provider !== '-' ? `${provider} / ${model}` : model
      }
      return formatProviderText(item, this, item.label || item.name || '')
    },
    legendTooltip (item) {
      if (!item || !item.children || !item.children.length) return item ? item.label : ''
      const lines = item.children.slice(0, 6).map(child => `${child.label}: ${formatShareRate(child.share)}`)
      return lines.join('\n')
    },
    onDimensionChange (e) {
      this.$emit('update:dimension', e.target.value)
    },
    onChartClick (params) {
      if (!params) return
      const index = params.dataIndex
      const bucket = this.buckets[index]
      if (!bucket) return
      this.$emit('select-bucket', bucket)
    },
  },
}
</script>

<style lang="less" scoped>
.token-bar-chart {
  min-width: 0;
}
.bar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin: 2px 0 4px;
}
.bar-hint {
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
.bar-warning {
  color: #d46b08;
  font-size: 12px;
  margin: 2px 0 4px;
}
.stack-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
  margin: 6px 0 2px;
}
.stack-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  color: rgba(0, 0, 0, 0.65);
  font-size: 12px;
}
.stack-legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  display: inline-block;
  flex-shrink: 0;
}
.stack-legend-label {
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.stack-legend-share {
  color: rgba(0, 0, 0, 0.45);
  font-variant-numeric: tabular-nums;
}
.bar-chart-wrap {
  width: 100%;
  min-height: 330px;
}
.usage-empty {
  min-height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(0, 0, 0, 0.45);
}
</style>
