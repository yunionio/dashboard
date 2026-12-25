<template>
  <div class="routing-traffic-panel p-3">
    <a-alert
      type="info"
      show-icon
      class="mb-3"
      :message="$t('aice.aiproxy.routing_traffic.hint')" />
    <div class="traffic-toolbar d-flex align-items-center flex-wrap mb-3">
      <a-radio-group v-model="rangeHours" button-style="solid" size="small">
        <a-radio-button v-for="option in rangeOptions" :key="option.value" :value="option.value">
          {{ option.label }}
        </a-radio-button>
      </a-radio-group>
      <a-button class="ml-2" size="small" icon="sync" :loading="loading" @click="fetchStats">
        {{ $t('common.refresh') }}
      </a-button>
      <span v-if="windowText" class="text-color-help ml-3">{{ windowText }}</span>
    </div>
    <a-alert v-if="errorMessage" type="error" show-icon :message="errorMessage" class="mb-3" />
    <a-spin :spinning="loading">
      <div class="traffic-summary mb-3">
        <div v-for="item in summaryItems" :key="item.label" class="traffic-summary-card">
          <div class="traffic-summary-label">{{ item.label }}</div>
          <div class="traffic-summary-value">{{ item.value }}</div>
        </div>
      </div>

      <div class="traffic-share-card mb-3">
        <div class="traffic-section-title">{{ $t('aice.aiproxy.routing_traffic.actual_share') }}</div>
        <template v-if="hasTraffic">
          <div class="traffic-share-bar">
            <div
              v-for="(target, index) in barTargets"
              :key="target.key"
              class="traffic-share-segment"
              :title="segmentTitle(target)"
              :style="segmentStyle(target, index)" />
          </div>
          <div class="traffic-legend">
            <div v-for="(target, index) in displayTargets" :key="target.key" class="traffic-legend-item">
              <span class="traffic-legend-dot" :style="{ background: colorForIndex(index) }" />
              <span class="traffic-legend-name">{{ targetName(target) }}</span>
              <span class="text-color-help">{{ formatTrafficPercent(target.share) }} · {{ formatTrafficCount(target.requests) }}</span>
            </div>
          </div>
        </template>
        <a-empty v-else :description="$t('aice.aiproxy.routing_traffic.empty')" />
      </div>

      <a-table
        :columns="columns"
        :data-source="displayTargets"
        :pagination="false"
        :row-key="rowKey"
        :scroll="{ x: 1620 }"
        size="small">
        <template v-slot:target="text, row">
          <div>
            <div class="traffic-target-name">{{ targetName(row) }}</div>
            <div v-if="providerName(row)" class="text-color-help">{{ providerName(row) }}</div>
            <a-tag v-if="row.is_history_only" class="mt-1">{{ $t('aice.aiproxy.routing_traffic.history_only') }}</a-tag>
            <a-tag v-else-if="!row.enabled" color="orange" class="mt-1">{{ $t('aice.aiproxy.routing_traffic.disabled') }}</a-tag>
          </div>
        </template>
        <template v-slot:last_error="text, row">
          <a-tooltip v-if="row.last_error_message || row.last_error_class" :title="lastErrorDetail(row)">
            <span>
              <a-tag v-if="row.last_error_class" color="red">{{ errorClassLabel(row.last_error_class) }}</a-tag>
              <span v-if="row.last_error_message" class="text-color-help ml-1">{{ truncateErrorMessage(row.last_error_message) }}</span>
            </span>
          </a-tooltip>
          <span v-else>-</span>
        </template>
        <template v-slot:actions="text, row">
          <a-button
            type="link"
            size="small"
            :disabled="!row.target_id"
            @click="viewRequests(row)">
            {{ row.requests > 0 ? $t('aice.aiproxy.routing_traffic.view_requests') : $t('aice.aiproxy.routing_traffic.view_attempts') }}
          </a-button>
        </template>
      </a-table>
    </a-spin>
  </div>
</template>

<script>
import { Manager } from '@/utils/manager'
import { errorClassLabel as formatErrorClassLabel, extractAiproxyError, formatMicros, unwrapAiproxyActionData } from '@Ai/utils/aiproxyFormat'
import {
  buildRouteStatsWindow,
  formatTrafficCount,
  formatTrafficHour,
  formatTrafficPercent,
  normalizeRouteStats,
  routeTargetTotalTokens,
  routeTrafficColor,
} from '@Ai/utils/aiproxyRouteStats'

function emptyStats () {
  return normalizeRouteStats({})
}

export default {
  name: 'AiRoutingTrafficPanel',
  props: {
    resId: { type: String, default: '' },
    data: { type: Object, default: () => ({}) },
  },
  data () {
    return {
      rangeHours: 24,
      loading: false,
      errorMessage: '',
      stats: emptyStats(),
      fetchSeq: 0,
    }
  },
  computed: {
    rangeOptions () {
      return [
        { value: 1, label: this.$t('aice.aiproxy.routing_traffic.range_1h') },
        { value: 24, label: this.$t('aice.aiproxy.routing_traffic.range_24h') },
        { value: 168, label: this.$t('aice.aiproxy.routing_traffic.range_7d') },
        { value: 720, label: this.$t('aice.aiproxy.routing_traffic.range_30d') },
      ]
    },
    displayTargets () {
      return this.stats.targets || []
    },
    barTargets () {
      return this.displayTargets.filter(item => item.share > 0)
    },
    hasTraffic () {
      return this.stats.total_requests > 0 && this.barTargets.length > 0
    },
    currency () {
      const target = this.displayTargets.find(item => item.currency)
      return target ? target.currency : ''
    },
    windowText () {
      if (!this.stats.since_hour && !this.stats.until_hour) return ''
      return `${formatTrafficHour(this.stats.since_hour)} ~ ${formatTrafficHour(this.stats.until_hour)}`
    },
    summaryItems () {
      const stats = this.stats
      const successRate = stats.total_requests > 0 ? (stats.total_successes * 100) / stats.total_requests : 0
      return [
        { label: this.$t('aice.aiproxy.routing_traffic.total_requests'), value: formatTrafficCount(stats.total_requests) },
        { label: this.$t('aice.aiproxy.routing_traffic.success_rate'), value: stats.total_requests > 0 ? formatTrafficPercent(successRate) : '-' },
        { label: this.$t('aice.aiproxy.routing_traffic.failures'), value: formatTrafficCount(stats.total_failures) },
        { label: this.$t('aice.aiproxy.routing_traffic.attempts'), value: formatTrafficCount(stats.total_attempts) },
        { label: this.$t('aice.aiproxy.routing_traffic.skipped_count'), value: formatTrafficCount(stats.total_skipped_count) },
        { label: this.$t('aice.aiproxy.routing_traffic.fallback_count'), value: formatTrafficCount(stats.total_fallback_count) },
        { label: this.$t('aice.aiproxy.routing_traffic.tokens'), value: formatTrafficCount(stats.total_tokens) },
        { label: this.$t('aice.aiproxy.routing_traffic.cost'), value: formatMicros(stats.total_cost_micro, this.currency) },
      ]
    },
    columns () {
      return [
        {
          title: this.$t('aice.aiproxy.routing_traffic.target'),
          dataIndex: 'target_id',
          width: 260,
          scopedSlots: { customRender: 'target' },
        },
        {
          title: this.$t('aice.aiproxy.target_priority_short'),
          dataIndex: 'priority',
          width: 90,
          customRender: (_, row) => row.is_history_only ? '-' : row.priority,
        },
        {
          title: this.$t('aice.aiproxy.target_weight_short'),
          dataIndex: 'weight',
          width: 90,
          customRender: (_, row) => row.is_history_only ? '-' : row.weight,
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.configured_share'),
          dataIndex: 'configured_share',
          width: 120,
          customRender: (_, row) => formatTrafficPercent(row.configured_share),
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.requests'),
          dataIndex: 'requests',
          width: 100,
          customRender: (_, row) => formatTrafficCount(row.requests),
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.actual_share'),
          dataIndex: 'share',
          width: 110,
          customRender: (_, row) => formatTrafficPercent(row.share),
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.success_failure'),
          dataIndex: 'successes',
          width: 120,
          customRender: (_, row) => `${formatTrafficCount(row.successes)} / ${formatTrafficCount(row.failures)}`,
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.attempts'),
          dataIndex: 'attempts',
          width: 110,
          customRender: (_, row) => formatTrafficCount(row.attempts),
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.attempt_success_failure'),
          dataIndex: 'attempt_successes',
          width: 130,
          customRender: (_, row) => `${formatTrafficCount(row.attempt_successes)} / ${formatTrafficCount(row.attempt_failures)}`,
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.skipped_count'),
          dataIndex: 'skipped_count',
          width: 100,
          customRender: (_, row) => formatTrafficCount(row.skipped_count),
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.fallback_count'),
          dataIndex: 'fallback_count',
          width: 100,
          customRender: (_, row) => formatTrafficCount(row.fallback_count),
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.last_error'),
          dataIndex: 'last_error_class',
          width: 170,
          scopedSlots: { customRender: 'last_error' },
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.latency'),
          dataIndex: 'latency_avg_ms',
          width: 150,
          customRender: (_, row) => row.requests > 0 ? `${Math.round(row.latency_avg_ms)}ms / ${row.latency_max_ms}ms` : '-',
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.tokens'),
          dataIndex: 'uncached_input_tokens',
          width: 110,
          customRender: (_, row) => formatTrafficCount(routeTargetTotalTokens(row)),
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.cost'),
          dataIndex: 'cost_micro',
          width: 110,
          customRender: (_, row) => row.cost_micro ? formatMicros(row.cost_micro, row.currency || '') : '-',
        },
        {
          title: this.$t('common.action'),
          dataIndex: 'actions',
          width: 110,
          fixed: 'right',
          scopedSlots: { customRender: 'actions' },
        },
      ]
    },
  },
  watch: {
    resId: {
      immediate: true,
      handler (id) {
        if (id) this.fetchStats()
      },
    },
    rangeHours () {
      if (this.resId) this.fetchStats()
    },
  },
  methods: {
    formatTrafficPercent,
    formatTrafficCount,
    errorClassLabel (value) {
      return formatErrorClassLabel(value, this)
    },
    rowKey (row) {
      return row.key
    },
    routeTargetTotalTokens,
    colorForIndex (index) {
      return routeTrafficColor(index)
    },
    segmentStyle (target, index) {
      const displayIndex = this.displayTargets.findIndex(item => item.key === target.key)
      return {
        width: `${Math.max(0, target.share)}%`,
        background: routeTrafficColor(displayIndex >= 0 ? displayIndex : index),
      }
    },
    targetName (row) {
      return row.model_key || row.model_name || row.model_id || row.target_id || '-'
    },
    providerName (row) {
      if (row.provider_name && row.provider_key && row.provider_name !== row.provider_key) {
        return `${row.provider_name} (${row.provider_key})`
      }
      return row.provider_name || row.provider_key || row.provider_id || ''
    },
    segmentTitle (row) {
      return `${this.targetName(row)} ${this.formatTrafficPercent(row.share)} (${this.formatTrafficCount(row.requests)})`
    },
    truncateErrorMessage (value) {
      const text = String(value || '').trim()
      if (!text) return ''
      return text.length > 36 ? `${text.slice(0, 36)}...` : text
    },
    lastErrorDetail (row) {
      return [row.last_error_class ? this.errorClassLabel(row.last_error_class) : '', row.last_error_message].filter(Boolean).join('\n')
    },
    viewRequests (row) {
      if (!row || !row.target_id) return
      this.$emit('view-requests', {
        targetId: row.target_id,
        mode: row.requests > 0 ? 'final' : 'attempt',
      })
    },
    async fetchStats () {
      if (!this.resId) {
        this.stats = emptyStats()
        return
      }
      const seq = ++this.fetchSeq
      this.loading = true
      this.errorMessage = ''
      try {
        const res = await new Manager('ai_routings').performAction({
          id: this.resId,
          action: 'target-stats',
          data: buildRouteStatsWindow(this.rangeHours),
        })
        if (seq !== this.fetchSeq || this._isDestroyed) return
        this.stats = normalizeRouteStats(unwrapAiproxyActionData(res, 'ai_routing'))
      } catch (e) {
        if (seq !== this.fetchSeq || this._isDestroyed) return
        this.stats = emptyStats()
        this.errorMessage = extractAiproxyError(e) || this.$t('common.error')
      } finally {
        if (seq === this.fetchSeq && !this._isDestroyed) {
          this.loading = false
        }
      }
    },
  },
}
</script>

<style lang="less" scoped>
.routing-traffic-panel {
  min-width: 0;
}
.traffic-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 12px;
}
.traffic-summary-card {
  padding: 12px;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  background: #fafafa;
}
.traffic-summary-label {
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  margin-bottom: 4px;
}
.traffic-summary-value {
  font-size: 20px;
  font-weight: 600;
  line-height: 28px;
}
.traffic-share-card {
  padding: 12px;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
}
.traffic-section-title {
  font-weight: 500;
  margin-bottom: 10px;
}
.traffic-share-bar {
  display: flex;
  width: 100%;
  height: 18px;
  overflow: hidden;
  border-radius: 4px;
  background: #f0f0f0;
}
.traffic-share-segment {
  height: 100%;
  min-width: 2px;
  transition: width 0.2s ease;
}
.traffic-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-top: 10px;
}
.traffic-legend-item {
  display: inline-flex;
  align-items: center;
  font-size: 13px;
}
.traffic-legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  margin-right: 6px;
  flex-shrink: 0;
}
.traffic-legend-name {
  margin-right: 6px;
}
.traffic-target-name {
  font-weight: 500;
}
</style>
