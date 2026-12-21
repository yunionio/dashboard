<template>
  <div class="usage-hero">
    <div
      v-for="card in cards"
      :key="card.key"
      class="hero-card"
      :class="{ 'is-active': card.selectable && activeMetric === card.key, 'is-selectable': card.selectable }"
      :title="card.title"
      @click="selectCard(card)">
      <div class="hero-label">{{ card.label }}</div>
      <div class="hero-value">
        <span v-if="loading">...</span>
        <span v-else>{{ card.value }}</span>
      </div>
      <div class="hero-sub">{{ card.sub }}</div>
    </div>
  </div>
</template>

<script>
import { formatCompact, formatDuration, formatInt, formatRate } from '../utils/usageFormat'

export default {
  name: 'AiproxyUsageHero',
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
    activeMetric: {
      type: String,
      default: 'requests',
    },
  },
  computed: {
    summary () {
      return (this.overviewData && this.overviewData.summary) || {}
    },
    latency () {
      return (this.analysisData && this.analysisData.latency_diagnostics) || {}
    },
    cards () {
      const s = this.summary
      const d = this.latency
      const successRate = s.request_count > 0
        ? formatRate((s.success_count || 0) / s.request_count)
        : '-'
      const cacheRate = formatRate(s.cache_rate)
      const tokens = formatCompact(s.token_count)
      const requests = formatCompact(s.request_count)
      const avgLatency = formatDuration(s.avg_latency_ms)
      const p50 = d.p50_latency_ms != null ? formatDuration(d.p50_latency_ms) : '-'
      const p95 = d.p95_latency_ms != null ? formatDuration(d.p95_latency_ms) : '-'
      return [
        {
          key: 'requests',
          selectable: true,
          label: this.$t('aice.aiproxy.usage.request_count'),
          value: requests,
          title: formatInt(s.request_count),
          sub: `${this.$t('aice.aiproxy.usage.success_rate_short')} ${successRate} · ${this.$t('aice.aiproxy.usage.failed')} ${formatInt(s.failure_count)}`,
        },
        {
          key: 'tokens',
          selectable: true,
          label: this.$t('aice.aiproxy.usage.token_count'),
          value: tokens,
          title: formatInt(s.token_count),
          sub: `${this.$t('aice.aiproxy.usage.input_token_short')} ${formatCompact(s.input_tokens)} · ${this.$t('aice.aiproxy.usage.output_token_short')} ${formatCompact(s.output_tokens)}`,
        },
        {
          key: 'cache_rate',
          selectable: false,
          label: this.$t('aice.aiproxy.usage.cache_hit_rate'),
          value: cacheRate,
          title: cacheRate,
          sub: `${this.$t('aice.aiproxy.usage.cached_tokens')} ${formatCompact(s.cached_tokens)}`,
        },
        {
          key: 'latency',
          selectable: false,
          label: this.$t('aice.aiproxy.usage.avg_latency'),
          value: avgLatency,
          title: avgLatency,
          sub: `P50 ${p50} · P95 ${p95}`,
        },
      ]
    },
  },
  methods: {
    selectCard (card) {
      if (!card.selectable) return
      this.$emit('update:metric', card.key)
    },
  },
}
</script>

<style lang="less" scoped>
.usage-hero {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}
.hero-card {
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  padding: 14px 16px;
  min-width: 0;
}
.hero-card.is-selectable {
  cursor: pointer;
  transition: border-color 0.2s, box-shadow 0.2s;
  &:hover {
    border-color: #91d5ff;
    box-shadow: 0 2px 8px rgba(24, 144, 255, 0.12);
  }
}
.hero-card.is-active {
  border-color: #1890ff;
  box-shadow: 0 0 0 1px rgba(24, 144, 255, 0.15);
}
.hero-label {
  color: rgba(0, 0, 0, 0.65);
  font-size: 13px;
}
.hero-value {
  margin-top: 8px;
  font-size: 28px;
  line-height: 1.2;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.85);
  font-variant-numeric: tabular-nums;
}
.hero-sub {
  margin-top: 8px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (max-width: 992px) {
  .usage-hero {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
