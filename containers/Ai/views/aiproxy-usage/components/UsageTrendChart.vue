<template>
  <div class="usage-card trend-card">
    <div class="usage-card-header">
      <div class="usage-card-title">{{ title }}</div>
      <a-radio-group :value="metric" buttonStyle="solid" size="small" @change="onMetricChange">
        <a-radio-button
          v-for="item in metricOptions"
          :key="item.value"
          :value="item.value">{{ item.label }}</a-radio-button>
      </a-radio-group>
    </div>
    <template v-if="metric === 'tokens'">
      <a-row :gutter="16" class="token-mode-row">
        <a-col :xl="15" :lg="24">
          <usage-token-bar-chart
            :loading="loading"
            :buckets="tokenBuckets"
            :selected-key="selectedBucketKey"
            :breakdown="tokenBreakdown"
            :breakdown-loading="tokenBreakdownLoading"
            :breakdown-error="tokenBreakdownError"
            :dimension="tokenDimension"
            :category-colors="categoryColors"
            @update:dimension="$emit('update:token-dimension', $event)"
            @select-bucket="$emit('select-bucket', $event)" />
        </a-col>
        <a-col :xl="9" :lg="24" class="token-composition-col">
          <usage-bucket-composition
            :loading="bucketLoading"
            :error="bucketError"
            :bucket="selectedBucket"
            :data="bucketComposition"
            :dimension="tokenDimension"
            :category-colors="categoryColors"
            :provider-key-map="providerKeyMap"
            @apply-filter="$emit('apply-filter', $event)" />
        </a-col>
      </a-row>
    </template>
    <template v-else>
      <usage-request-area-chart
        :loading="loading"
        :series="series"
        :filters="filters" />
    </template>
  </div>
</template>

<script>
import UsageTokenBarChart from './UsageTokenBarChart'
import UsageBucketComposition from './UsageBucketComposition'
import UsageRequestAreaChart from './UsageRequestAreaChart'
import { USAGE_METRIC_OPTIONS } from '../constants'

export default {
  name: 'AiproxyUsageTrendChart',
  components: { UsageTokenBarChart, UsageBucketComposition, UsageRequestAreaChart },
  props: {
    loading: {
      type: Boolean,
      default: false,
    },
    series: {
      type: Array,
      default: () => [],
    },
    filters: {
      type: Object,
      default: () => ({}),
    },
    metric: {
      type: String,
      default: 'requests',
    },
    tokenBuckets: {
      type: Array,
      default: () => [],
    },
    selectedBucketKey: {
      type: String,
      default: '',
    },
    selectedBucket: {
      type: Object,
      default: null,
    },
    bucketComposition: {
      type: Object,
      default: null,
    },
    bucketLoading: {
      type: Boolean,
      default: false,
    },
    bucketError: {
      type: String,
      default: '',
    },
    providerKeyMap: {
      type: Object,
      default: () => ({}),
    },
    tokenBreakdown: {
      type: Object,
      default: null,
    },
    tokenBreakdownLoading: {
      type: Boolean,
      default: false,
    },
    tokenBreakdownError: {
      type: String,
      default: '',
    },
    tokenDimension: {
      type: String,
      default: 'provider',
    },
    categoryColors: {
      type: Object,
      default: () => ({}),
    },
  },
  computed: {
    title () {
      if (this.metric === 'tokens') return this.$t('aice.aiproxy.usage.token_usage_title')
      return this.$t('aice.aiproxy.usage.chart_request_trend')
    },
    metricOptions () {
      return USAGE_METRIC_OPTIONS.map(item => ({
        value: item.value,
        label: this.$t(item.labelKey),
      }))
    },
  },
  methods: {
    onMetricChange (e) {
      this.$emit('update:metric', e.target.value)
    },
  },
}
</script>

<style lang="less" scoped>
.usage-card {
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  padding: 12px 16px 8px;
  margin-bottom: 12px;
}
.usage-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.usage-card-title {
  font-size: 14px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.85);
}
.token-mode-row {
  margin-top: 10px;
}
.token-composition-col {
  border-left: 1px solid #f0f0f0;
  padding-left: 16px;
}
@media (max-width: 1199px) {
  .token-composition-col {
    border-left: none;
    padding-left: 8px;
    margin-top: 12px;
  }
}
.trend-legend {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin: 10px 0 2px;
}
.trend-legend-item {
  display: inline-flex;
  align-items: center;
  color: rgba(0, 0, 0, 0.65);
  font-size: 12px;
}
.trend-legend-dot {
  width: 14px;
  height: 3px;
  border-radius: 2px;
  margin-right: 6px;
  display: inline-block;
}
.trend-chart-wrap {
  min-height: 300px;
}
.usage-empty {
  min-height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(0, 0, 0, 0.45);
}
</style>
