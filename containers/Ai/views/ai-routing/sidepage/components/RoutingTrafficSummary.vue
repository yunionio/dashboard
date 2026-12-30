<template>
  <div class="traffic-summary-grid">
    <div class="traffic-kpi-card">
      <div class="kpi-title">{{ $t('aice.aiproxy.routing_traffic.total_requests') }}</div>
      <div class="kpi-primary-row">
        <div class="kpi-value">{{ formatCount(stats.total_requests) }}</div>
        <div class="kpi-side">
          <span class="kpi-side-label">{{ $t('aice.aiproxy.routing_traffic.success_rate') }}</span>
          <span class="kpi-side-value">{{ successRateText }}</span>
        </div>
      </div>
      <div class="kpi-bar">
        <template v-if="requestTotal > 0">
          <div
            class="kpi-bar-segment"
            :style="{ width: requestSuccessPercent + '%', background: requestColors.success }" />
          <div
            class="kpi-bar-segment"
            :style="{ width: requestFailurePercent + '%', background: requestColors.failure }" />
        </template>
      </div>
      <div class="kpi-foot">
        <span class="kpi-foot-item">
          <i class="kpi-dot" :style="{ background: requestColors.success }" />
          {{ $t('aice.aiproxy.observability.successes') }} {{ successCount }}
        </span>
        <span class="kpi-foot-item">
          <i class="kpi-dot" :style="{ background: requestColors.failure }" />
          {{ $t('aice.aiproxy.observability.failures') }} {{ failureCount }}
        </span>
        <span class="kpi-foot-item">{{ activeTargetsText }}</span>
      </div>
    </div>

    <div class="traffic-kpi-card">
      <div class="kpi-title">{{ $t('aice.aiproxy.routing_traffic.attempts') }}</div>
      <div class="kpi-primary-row">
        <div class="kpi-value">{{ formatCount(stats.total_attempts) }}</div>
        <div class="kpi-side">
          <span class="kpi-side-label">{{ $t('aice.aiproxy.routing_traffic.attempt_success_rate') }}</span>
          <span class="kpi-side-value">{{ attemptSuccessRateText }}</span>
        </div>
      </div>
      <div class="kpi-bar">
        <template v-if="attemptTotal > 0">
          <div
            class="kpi-bar-segment"
            :style="{ width: attemptSuccessPercent + '%', background: attemptColors.success }" />
          <div
            class="kpi-bar-segment"
            :style="{ width: attemptFailurePercent + '%', background: attemptColors.failure }" />
        </template>
      </div>
      <div class="kpi-foot">
        <span class="kpi-foot-item">
          <i class="kpi-dot" :style="{ background: attemptColors.success }" />
          {{ $t('aice.aiproxy.routing_traffic.attempt_successes') }} {{ attemptSuccessCount }}
        </span>
        <span class="kpi-foot-item">
          <i class="kpi-dot" :style="{ background: attemptColors.failure }" />
          {{ $t('aice.aiproxy.routing_traffic.attempt_failures') }} {{ attemptFailureCount }}
        </span>
        <span class="kpi-foot-item">{{ fallbackSkippedText }}</span>
      </div>
    </div>

    <div class="traffic-kpi-card">
      <div class="kpi-title">{{ $t('aice.aiproxy.routing_traffic.latency_overview') }}</div>
      <div class="kpi-primary-row">
        <div class="kpi-value">{{ avgLatencyText }}</div>
      </div>
      <div class="kpi-sub">{{ $t('aice.aiproxy.routing_traffic.avg_latency') }}</div>
      <div class="kpi-latency-meta">
        <span>{{ $t('aice.aiproxy.routing_traffic.max_latency') }}</span>
        <span class="kpi-latency-meta-value">{{ maxLatencyText }}</span>
      </div>
    </div>

    <div class="traffic-kpi-card">
      <div class="kpi-title">{{ $t('aice.aiproxy.routing_traffic.token_composition') }}</div>
      <div class="kpi-primary-row">
        <div class="kpi-value">{{ formatCount(tokenBreakdown.total) }}</div>
        <div class="kpi-side">
          <span class="kpi-side-label">{{ $t('aice.aiproxy.routing_traffic.tokens') }}</span>
        </div>
      </div>
      <div class="kpi-bar">
        <div
          v-for="item in visibleTokenSegments"
          :key="item.key"
          class="kpi-bar-segment"
          :style="{ width: item.percentRaw + '%', background: item.color }" />
      </div>
      <div class="token-legend">
        <div
          v-for="item in tokenSegments"
          :key="item.key"
          class="token-legend-item"
          :class="{ 'is-zero': item.value <= 0 }">
          <i class="kpi-dot" :style="{ background: item.color }" />
          <span class="token-legend-name">{{ item.label }}</span>
          <span class="token-legend-value">{{ formatCount(item.value) }} · {{ item.percentText }}</span>
        </div>
        <div v-if="tokenBreakdown.reasoning > 0" class="token-legend-item token-legend-reasoning">
          {{ $t('aice.aiproxy.routing_traffic.token_reasoning') }}: {{ formatCount(tokenBreakdown.reasoning) }}
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import {
  formatTrafficCount,
  formatTrafficPercent,
  routeTokenBreakdown,
} from '@Ai/utils/aiproxyRouteStats'

const REQUEST_COLORS = {
  success: '#52C41A',
  failure: '#FF4D4F',
}

const ATTEMPT_COLORS = {
  success: '#1890FF',
  failure: '#FA8C16',
}

function formatDurationMs (value) {
  const ms = Number(value) || 0
  if (ms <= 0) return '-'
  if (ms < 1000) return `${Math.round(ms)}ms`
  return `${(ms / 1000).toFixed(2)}s`
}

export default {
  name: 'RoutingTrafficSummary',
  props: {
    stats: {
      type: Object,
      default: () => ({}),
    },
  },
  data () {
    return {
      requestColors: REQUEST_COLORS,
      attemptColors: ATTEMPT_COLORS,
    }
  },
  computed: {
    totalRequests () {
      return Number(this.stats.total_requests) || 0
    },
    successCount () {
      return Number(this.stats.total_successes) || 0
    },
    failureCount () {
      return Number(this.stats.total_failures) || 0
    },
    successRate () {
      return this.totalRequests > 0 ? (this.successCount * 100) / this.totalRequests : null
    },
    successRateText () {
      return this.successRate == null ? '-' : formatTrafficPercent(this.successRate)
    },
    activeTargetsText () {
      const targets = Array.isArray(this.stats.targets) ? this.stats.targets : []
      const active = targets.filter(item => (Number(item.requests) || 0) > 0).length
      const configured = targets.filter(item => !item.is_history_only).length
      return `${this.$t('aice.aiproxy.routing_traffic.active_targets')} ${active}/${configured}`
    },
    requestTotal () {
      return this.successCount + this.failureCount
    },
    requestSuccessPercent () {
      return this.requestTotal > 0 ? (this.successCount * 100) / this.requestTotal : 0
    },
    requestFailurePercent () {
      return this.requestTotal > 0 ? (this.failureCount * 100) / this.requestTotal : 0
    },
    attemptSuccessCount () {
      return Number(this.stats.total_attempt_successes) || 0
    },
    attemptFailureCount () {
      return Number(this.stats.total_attempt_failures) || 0
    },
    attemptTotal () {
      return this.attemptSuccessCount + this.attemptFailureCount
    },
    attemptSuccessRate () {
      return this.attemptTotal > 0 ? (this.attemptSuccessCount * 100) / this.attemptTotal : null
    },
    attemptSuccessRateText () {
      return this.attemptSuccessRate == null ? '-' : formatTrafficPercent(this.attemptSuccessRate)
    },
    attemptSuccessPercent () {
      return this.attemptTotal > 0 ? (this.attemptSuccessCount * 100) / this.attemptTotal : 0
    },
    attemptFailurePercent () {
      return this.attemptTotal > 0 ? (this.attemptFailureCount * 100) / this.attemptTotal : 0
    },
    fallbackSkippedText () {
      return `${this.$t('aice.aiproxy.routing_traffic.fallback_count')} ${formatTrafficCount(this.stats.total_fallback_count)} · ${this.$t('aice.aiproxy.routing_traffic.skipped_count')} ${formatTrafficCount(this.stats.total_skipped_count)}`
    },
    latencyStats () {
      const targets = Array.isArray(this.stats.targets) ? this.stats.targets : []
      let latencyWeighted = 0
      let latencyRequests = 0
      let maxLatency = 0
      targets.forEach(target => {
        const requests = Number(target.requests) || 0
        if (requests > 0) {
          latencyWeighted += (Number(target.latency_avg_ms) || 0) * requests
          latencyRequests += requests
        }
        const targetMax = Number(target.latency_max_ms) || 0
        if (targetMax > maxLatency) maxLatency = targetMax
      })
      return {
        avg: latencyRequests > 0 ? latencyWeighted / latencyRequests : 0,
        max: maxLatency,
      }
    },
    avgLatencyText () {
      return this.latencyStats.avg > 0 ? formatDurationMs(this.latencyStats.avg) : '-'
    },
    maxLatencyText () {
      return this.latencyStats.max > 0 ? formatDurationMs(this.latencyStats.max) : '-'
    },
    tokenBreakdown () {
      return routeTokenBreakdown(this.stats)
    },
    tokenSegments () {
      const total = this.tokenBreakdown.total
      const items = [
        { key: 'uncachedInput', color: '#1890FF', label: this.$t('aice.aiproxy.routing_traffic.token_uncached_input'), value: this.tokenBreakdown.uncachedInput },
        { key: 'cachedRead', color: '#13C2C2', label: this.$t('aice.aiproxy.routing_traffic.token_cached_read'), value: this.tokenBreakdown.cachedRead },
        { key: 'cacheWrite', color: '#FAAD14', label: this.$t('aice.aiproxy.routing_traffic.token_cache_write'), value: this.tokenBreakdown.cacheWrite },
        { key: 'output', color: '#52C41A', label: this.$t('aice.aiproxy.routing_traffic.token_output'), value: this.tokenBreakdown.output },
      ]
      return items.map(item => ({
        ...item,
        percentRaw: total > 0 ? (item.value * 100) / total : 0,
        percentText: total > 0 ? formatTrafficPercent((item.value * 100) / total) : '0%',
      }))
    },
    visibleTokenSegments () {
      return this.tokenSegments.filter(item => item.value > 0)
    },
  },
  methods: {
    formatCount (value) {
      return formatTrafficCount(value)
    },
  },
}
</script>

<style lang="less" scoped>
.traffic-summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
@media (max-width: 1200px) {
  .traffic-summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 700px) {
  .traffic-summary-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
.traffic-kpi-card {
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid #f0f0f0;
  border-radius: 6px;
  background: #fff;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.kpi-title {
  color: rgba(0, 0, 0, 0.65);
  font-size: 13px;
  line-height: 20px;
}
.kpi-primary-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  min-height: 34px;
}
.kpi-value {
  color: rgba(0, 0, 0, 0.85);
  font-size: 26px;
  font-weight: 600;
  line-height: 32px;
  font-variant-numeric: tabular-nums;
}
.kpi-side {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  min-width: 0;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  white-space: nowrap;
}
.kpi-side-value {
  color: rgba(0, 0, 0, 0.65);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.kpi-sub {
  margin-top: -4px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  line-height: 18px;
}
.kpi-bar {
  display: flex;
  width: 100%;
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: #f0f0f0;
}
.kpi-bar-segment {
  height: 100%;
  transition: width 0.2s ease;
}
.kpi-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  line-height: 18px;
  min-height: 18px;
}
.kpi-foot-item {
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
}
.kpi-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 4px;
  flex-shrink: 0;
}
.kpi-latency-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  line-height: 18px;
}
.kpi-latency-meta-value {
  color: rgba(0, 0, 0, 0.65);
  font-variant-numeric: tabular-nums;
}
.token-legend {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 8px;
  font-size: 12px;
}
.token-legend-item {
  display: inline-flex;
  align-items: center;
  min-width: 0;
  color: rgba(0, 0, 0, 0.65);
}
.token-legend-item.is-zero {
  color: rgba(0, 0, 0, 0.35);
}
.token-legend-item.is-zero .token-legend-value {
  color: rgba(0, 0, 0, 0.3);
}
.token-legend-name {
  margin-right: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.token-legend-value {
  color: rgba(0, 0, 0, 0.45);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.token-legend-reasoning {
  grid-column: 1 / -1;
  color: rgba(0, 0, 0, 0.45);
}
</style>
