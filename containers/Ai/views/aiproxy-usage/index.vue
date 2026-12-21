<template>
  <div class="aiproxy-usage-page">
    <page-header
      :title="$t('aice.aiproxy.usage.title')"
      :tabs="tabs"
      :currentTab.sync="currentTab" />
    <page-body>
      <usage-toolbar
        :filters="filters"
        :loading="loading"
        :time-only="!isOverviewTab"
        @update:filters="onFiltersUpdate"
        @refresh="onRefresh" />
      <template v-if="isOverviewTab">
        <truncated-alert :visible="truncated" />
        <a-alert
          v-if="loadError"
          class="mb-3"
          type="error"
          show-icon
          :message="loadError">
          <a-button size="small" @click="fetchUsage">{{ $t('aice.aiproxy.observability.search') }}</a-button>
        </a-alert>
        <usage-hero
          :loading="loading"
          :overview-data="overviewData"
          :analysis-data="analysisData"
          :active-metric="chartMetric"
          @update:metric="onMetricChange" />
        <usage-trend-chart
          :loading="loading"
          :series="series"
          :filters="filters"
          :metric="chartMetric"
          :token-buckets="tokenBuckets"
          :selected-bucket-key="selectedBucketKey"
          :selected-bucket="compositionBucket"
          :bucket-composition="compositionData"
          :bucket-loading="compositionLoading"
          :bucket-error="compositionError"
          :provider-key-map="providerKeyMap"
          :token-breakdown="tokenBreakdown"
          :token-breakdown-loading="tokenBreakdownLoading"
          :token-breakdown-error="tokenBreakdownError"
          :token-dimension="tokenDimension"
          :category-colors="tokenCategoryColors"
          @update:metric="onMetricChange"
          @update:token-dimension="onTokenDimensionChange"
          @select-bucket="onSelectBucket"
          @apply-filter="onApplyFilter" />
        <usage-api-key-distribution
          :loading="compositionLoading"
          :data="compositionData"
          :filters="filters"
          @apply-filter="onApplyFilter" />
        <usage-breakdown-card
          :loading="loading"
          :overview-data="overviewData"
          :analysis-data="analysisData"
          :filters="filters"
          :dimension="breakdownDimension"
          @update:dimension="onDimensionChange"
          @apply-filter="onApplyFilter" />
        <usage-calendar-heatmap
          :loading="heatmapLoading"
          :error="heatmapError"
          :data="heatmapData"
          :filters="filters"
          :value-key="heatmapValueKey"
          :window-end="heatmapWindowEnd"
          :can-shift-next="canShiftHeatmapNext"
          :is-latest-window="isLatestHeatmapWindow"
          @retry="fetchHeatmap"
          @shift-window="onShiftHeatmapWindow"
          @reset-window="onResetHeatmapWindow"
          @select-range="onSelectHeatmapRange" />
      </template>
      <aiproxy-observability-panel
        v-else
        :tab="currentTab"
        :loading="false"
        :filters="filters"
        :refresh-key="observabilityRefreshKey" />
    </page-body>
  </div>
</template>

<script>
import moment from 'moment'
import {
  DEFAULT_TOKEN_DIMENSION,
  USAGE_BREAKDOWN_DIMENSIONS,
  USAGE_METRIC_OPTIONS,
  USAGE_TOKEN_DIMENSIONS,
  buildRouteQueryFromState,
  buildUsageQueryParams,
  filtersFromRouteQuery,
  resolveUsageTimeRange,
} from './constants'
import { buildUsageTokenBuckets } from './utils/usageChart'
import { getHeatmapDateWindow, resolveBrowserTimezone } from './utils/usageHeatmap'
import { buildApiKeyColorMap, buildCategoryColorMap, colorForIndex } from './utils/usageColors'
import TruncatedAlert from './components/TruncatedAlert'
import UsageToolbar from './components/UsageToolbar'
import UsageHero from './components/UsageHero'
import UsageTrendChart from './components/UsageTrendChart'
import UsageBreakdownCard from './components/UsageBreakdownCard'
import UsageApiKeyDistribution from './components/UsageApiKeyDistribution'
import UsageCalendarHeatmap from './components/UsageCalendarHeatmap'
import AiproxyObservabilityPanel from './components/AiproxyObservabilityPanel'

const VALID_TABS = ['overview', 'requests', 'events']
const REQUEST_KEY = {
  ANALYSIS_MAIN: 'usage-analysis-main',
  ANALYSIS_BUCKET: 'usage-analysis-bucket',
  TOKEN_BREAKDOWN: 'usage-token-breakdown',
}

function isCanceledError (err) {
  return !!(err && (err.__CANCEL__ || err.code === 'ERR_CANCELED' || err.message === 'canceled'))
}

function errorMessage (err) {
  const msg = (err && err.data && (err.data.message || err.data.error)) || (err && err.message) || 'request failed'
  return typeof msg === 'string' ? msg : JSON.stringify(msg)
}

export default {
  name: 'AiProxyUsage',
  components: {
    TruncatedAlert,
    UsageToolbar,
    UsageHero,
    UsageTrendChart,
    UsageBreakdownCard,
    UsageApiKeyDistribution,
    UsageCalendarHeatmap,
    AiproxyObservabilityPanel,
  },
  data () {
    const query = (this.$route && this.$route.query) || {}
    const initialTab = VALID_TABS.includes(query.tab) ? query.tab : 'overview'
    const metric = USAGE_METRIC_OPTIONS.some(item => item.value === query.metric) ? query.metric : 'tokens'
    const dimension = USAGE_BREAKDOWN_DIMENSIONS.some(item => item.value === query.dimension) ? query.dimension : 'provider'
    const tokenDimension = USAGE_TOKEN_DIMENSIONS.some(item => item.value === query.token_dimension) ? query.token_dimension : DEFAULT_TOKEN_DIMENSION
    return {
      tabs: [
        { key: 'overview', label: this.$t('aice.aiproxy.usage.overview_tab') },
        { key: 'requests', label: this.$t('aice.aiproxy.request_records') },
        { key: 'events', label: this.$t('aice.aiproxy.health_events') },
      ],
      currentTab: initialTab,
      filters: filtersFromRouteQuery(query),
      chartMetric: metric,
      breakdownDimension: dimension,
      tokenDimension,
      tokenBreakdown: null,
      tokenBreakdownLoading: false,
      tokenBreakdownError: '',
      tokenBreakdownSeq: 0,
      loading: false,
      overviewData: null,
      overviewLoadedKey: '',
      analysisData: null,
      truncated: false,
      loadError: '',
      requestSeq: 0,
      selectedBucketKey: '',
      bucketComposition: null,
      bucketLoading: false,
      bucketError: '',
      bucketRequestSeq: 0,
      activeTimeRange: null,
      heatmapData: null,
      heatmapLoading: false,
      heatmapError: '',
      heatmapSeq: 0,
      heatmapWindowEnd: '',
      observabilityRefreshKey: 0,
      manager: null,
    }
  },
  computed: {
    isOverviewTab () {
      return this.currentTab === 'overview'
    },
    series () {
      return (this.overviewData && this.overviewData.series) || []
    },
    heatmapValueKey () {
      return this.chartMetric === 'tokens' ? 'token_count' : 'request_count'
    },
    heatmapTimezone () {
      return this.filters.timezone || resolveBrowserTimezone()
    },
    heatmapDateWindow () {
      const end = this.heatmapWindowEnd || moment().format('YYYY-MM-DD')
      return getHeatmapDateWindow(end, 53)
    },
    heatmapFilters () {
      const filters = {}
      ;['api_key_id', 'model', 'provider', 'source', 'result', 'auth_index'].forEach(key => {
        if (this.filters[key]) filters[key] = this.filters[key]
      })
      return filters
    },
    heatmapRequestKey () {
      return JSON.stringify({
        filters: this.heatmapFilters,
        startDate: this.heatmapDateWindow.startDate,
        endDate: this.heatmapDateWindow.endDate,
        timezone: this.heatmapTimezone,
      })
    },
    isLatestHeatmapWindow () {
      const today = moment().format('YYYY-MM-DD')
      return !this.heatmapWindowEnd || this.heatmapWindowEnd >= today
    },
    canShiftHeatmapNext () {
      return !this.isLatestHeatmapWindow
    },
    currentRangeKey () {
      const timeRange = this.activeTimeRange || resolveUsageTimeRange(this.filters)
      return JSON.stringify({
        start: timeRange.start,
        end: timeRange.end,
        api_key_id: this.filters.api_key_id || '',
        model: this.filters.model || '',
        provider: this.filters.provider || '',
        source: this.filters.source || '',
        result: this.filters.result || '',
        auth_index: this.filters.auth_index || '',
        timezone: this.filters.timezone || '',
      })
    },
    seriesRangeReady () {
      return !!(this.overviewData && this.overviewLoadedKey && this.overviewLoadedKey === this.currentRangeKey)
    },
    tokenCategoryColors () {
      if (this.tokenDimension === 'api_key') {
        const ids = []
        ;((this.analysisData && this.analysisData.api_key_composition) || []).forEach(item => {
          if (item && item.id) ids.push(item.id)
        })
        const map = buildApiKeyColorMap(ids)
        const totals = {}
        ;((this.tokenBreakdown && this.tokenBreakdown.buckets) || []).forEach(bucket => {
          ;(bucket.items || []).forEach(item => {
            const id = item.id || item.name || 'unknown'
            totals[id] = (totals[id] || 0) + (Number(item.token_count) || 0)
          })
        })
        const extraIds = Object.keys(totals).filter(id => !map[id]).sort()
        extraIds.forEach((id, index) => {
          map[id] = colorForIndex(ids.length + index)
        })
        return map
      }
      const totals = {}
      ;((this.tokenBreakdown && this.tokenBreakdown.buckets) || []).forEach(bucket => {
        ;(bucket.items || []).forEach(item => {
          const id = item.id || item.name || 'unknown'
          totals[id] = (totals[id] || 0) + (Number(item.token_count) || 0)
        })
      })
      if (!Object.keys(totals).length && this.analysisData) {
        const dataKey = this.tokenDimension === 'model' ? 'model_composition' : 'ai_provider_composition'
        ;(this.analysisData[dataKey] || []).forEach(item => {
          const id = item.id || item.name || 'unknown'
          totals[id] = Number(item.token_count) || 0
        })
      }
      return buildCategoryColorMap(totals)
    },
    tokenBuckets () {
      if (this.chartMetric !== 'tokens' || !this.seriesRangeReady) return []
      return buildUsageTokenBuckets(this.series, this.activeTimeRange || resolveUsageTimeRange(this.filters))
    },
    selectedBucket () {
      if (!this.tokenBuckets.length) return null
      return this.tokenBuckets.find(bucket => bucket.key === this.selectedBucketKey) || null
    },
    compositionBucket () {
      if (this.selectedBucket) return this.selectedBucket
      const range = this.activeTimeRange || resolveUsageTimeRange(this.filters)
      if (!range.start || !range.end) return null
      return {
        key: `range:${range.start}:${range.end}`,
        start: range.start,
        end: range.end,
        rangeLabel: `${moment(range.start).format('YYYY-MM-DD HH:mm')} ~ ${moment(range.end).format('YYYY-MM-DD HH:mm')}`,
        isFullRange: true,
      }
    },
    compositionData () {
      if (this.selectedBucket) return this.bucketComposition
      return this.seriesRangeReady ? this.analysisData : null
    },
    compositionLoading () {
      if (this.selectedBucket) return this.bucketLoading
      return this.loading || !this.seriesRangeReady
    },
    compositionError () {
      if (this.selectedBucket) return this.bucketError
      if (!this.seriesRangeReady && this.loadError) return this.loadError
      return ''
    },
    bucketRequestKey () {
      if (this.chartMetric !== 'tokens' || !this.selectedBucket) return ''
      return `${this.selectedBucket.key}|${JSON.stringify(this.filters)}`
    },
    providerKeyMap () {
      const map = {}
      const health = (this.overviewData && this.overviewData.service_health) || []
      health.forEach(row => {
        const key = row.provider || row.provider_name
        if (!key) return
        if (row.provider_name) map[row.provider_name] = key
        if (row.provider) map[row.provider] = key
      })
      return map
    },
  },
  watch: {
    currentTab (tab) {
      this.syncRoute()
      if (tab === 'overview') {
        if (!this.overviewData && !this.loading) this.fetchUsage()
        if (!this.heatmapData && !this.heatmapLoading) this.fetchHeatmap()
      }
    },
    '$route.query.tab' (tab) {
      if (VALID_TABS.includes(tab) && tab !== this.currentTab) {
        this.currentTab = tab
      }
    },
    tokenBuckets () {
      this.ensureSelectedBucket()
    },
    chartMetric (metric) {
      if (metric === 'tokens') {
        this.ensureSelectedBucket()
      } else {
        this.bucketRequestSeq++
        this.selectedBucketKey = ''
        this.bucketComposition = null
        this.bucketLoading = false
        this.bucketError = ''
      }
    },
    bucketRequestKey () {
      this.fetchBucketComposition()
    },
    heatmapRequestKey () {
      this.fetchHeatmap()
    },
  },
  created () {
    this.manager = new this.$Manager('ai_proxy_usage', 'v2')
    this.bucketCache = new Map()
    this.tokenBreakdownCache = new Map()
    if (this.isOverviewTab) {
      this.fetchUsage()
      this.fetchHeatmap()
    }
  },
  beforeDestroy () {
    this.requestSeq++
    this.bucketRequestSeq++
    this.tokenBreakdownSeq++
    this.heatmapSeq++
    this.manager = null
    if (this.bucketCache) {
      this.bucketCache.clear()
    }
    if (this.tokenBreakdownCache) {
      this.tokenBreakdownCache.clear()
    }
  },
  methods: {
    syncRoute () {
      const query = buildRouteQueryFromState({
        tab: this.currentTab,
        filters: this.filters,
        metric: this.chartMetric,
        dimension: this.breakdownDimension,
        tokenDimension: this.tokenDimension,
      })
      const current = this.$route.query || {}
      const same = Object.keys(query).length === Object.keys(current).length &&
        Object.keys(query).every(key => String(query[key]) === String(current[key]))
      if (same) return
      this.$router.replace({ path: this.$route.path, query }).catch(() => {})
    },
    resetBucketSelection () {
      this.selectedBucketKey = ''
      this.bucketComposition = null
      this.bucketLoading = false
      this.bucketError = ''
      this.bucketRequestSeq++
    },
    onFiltersUpdate (newFilters) {
      const changed = Object.keys(newFilters || {}).some(key => this.filters[key] !== newFilters[key])
      if (!changed) return
      this.filters = { ...this.filters, ...newFilters }
      this.resetBucketSelection()
      this.syncRoute()
      if (this.isOverviewTab) {
        this.fetchUsage()
      }
    },
    onApplyFilter (payload) {
      if (!payload) return
      let patch = payload.filters
      if (!patch && payload.field) patch = { [payload.field]: payload.value }
      if (!patch) patch = payload
      const keys = Object.keys(patch).filter(key => patch[key] != null && patch[key] !== '')
      if (!keys.length) return
      const next = { ...this.filters }
      const allActive = keys.every(key => next[key] === patch[key])
      keys.forEach(key => {
        next[key] = allActive ? '' : patch[key]
      })
      if (!allActive && keys.includes('provider') && !keys.includes('model') && next.model) {
        next.model = ''
      }
      this.filters = next
      this.resetBucketSelection()
      this.syncRoute()
      this.fetchUsage()
    },
    onMetricChange (metric) {
      if (!USAGE_METRIC_OPTIONS.some(item => item.value === metric)) return
      this.chartMetric = metric
      this.syncRoute()
      if (metric === 'tokens') {
        this.ensureSelectedBucket()
        this.fetchTokenBreakdown()
      } else {
        this.tokenBreakdownSeq++
        this.tokenBreakdownLoading = false
        this.tokenBreakdownError = ''
      }
    },
    onTokenDimensionChange (dimension) {
      if (!USAGE_TOKEN_DIMENSIONS.some(item => item.value === dimension)) return
      if (dimension === this.tokenDimension) return
      this.tokenDimension = dimension
      this.syncRoute()
      this.fetchTokenBreakdown()
    },
    resolveRequestTimeRange (timeRange) {
      return timeRange || this.activeTimeRange || resolveUsageTimeRange(this.filters)
    },
    async fetchTokenBreakdown (timeRange = null) {
      if (!this.manager || this.chartMetric !== 'tokens') return
      const key = `${this.tokenDimension}|${JSON.stringify(this.filters)}`
      const seq = ++this.tokenBreakdownSeq
      if (this.tokenBreakdownCache.has(key)) {
        this.tokenBreakdown = this.tokenBreakdownCache.get(key)
        this.tokenBreakdownLoading = false
        this.tokenBreakdownError = ''
        return
      }
      this.tokenBreakdownLoading = true
      this.tokenBreakdownError = ''
      this.tokenBreakdown = null
      const scope = (this.$store && this.$store.getters && this.$store.getters.scope) || ''
      const range = this.resolveRequestTimeRange(timeRange)
      const params = buildUsageQueryParams({
        ...this.filters,
        start: range.start,
        end: range.end,
      }, {
        dimension: this.tokenDimension,
        $t: REQUEST_KEY.TOKEN_BREAKDOWN,
      }, scope)
      try {
        const res = await this.manager.get({ id: 'token-breakdown', params })
        if (seq !== this.tokenBreakdownSeq) return
        const data = (res && res.data) || {}
        this.tokenBreakdown = data
        this.tokenBreakdownCache.set(key, data)
      } catch (err) {
        if (seq !== this.tokenBreakdownSeq) return
        this.tokenBreakdown = null
        if (isCanceledError(err)) return
        this.tokenBreakdownError = errorMessage(err)
      } finally {
        if (seq === this.tokenBreakdownSeq) {
          this.tokenBreakdownLoading = false
        }
      }
    },
    onSelectBucket (bucket) {
      if (!bucket || !bucket.key) return
      this.selectedBucketKey = bucket.key
    },
    ensureSelectedBucket () {
      if (this.chartMetric !== 'tokens') return
      const buckets = this.tokenBuckets
      if (!this.selectedBucketKey) return
      if (buckets.some(bucket => bucket.key === this.selectedBucketKey)) return
      this.selectedBucketKey = ''
      this.bucketComposition = null
      this.bucketLoading = false
      this.bucketError = ''
      this.bucketRequestSeq++
    },
    async fetchBucketComposition () {
      const bucket = this.selectedBucket
      const requestKey = this.bucketRequestKey
      if (!bucket || !requestKey || !this.manager) {
        this.bucketComposition = null
        this.bucketLoading = false
        this.bucketError = ''
        return
      }
      const seq = ++this.bucketRequestSeq
      if (this.bucketCache.has(requestKey)) {
        this.bucketComposition = this.bucketCache.get(requestKey)
        this.bucketLoading = false
        this.bucketError = ''
        return
      }
      this.bucketLoading = true
      this.bucketError = ''
      const scope = (this.$store && this.$store.getters && this.$store.getters.scope) || ''
      const params = buildUsageQueryParams({
        ...this.filters,
        range: 'custom',
        start: bucket.start,
        end: bucket.end,
      }, {
        $t: REQUEST_KEY.ANALYSIS_BUCKET,
      }, scope)
      try {
        const res = await this.manager.get({ id: 'analysis', params })
        if (seq !== this.bucketRequestSeq || requestKey !== this.bucketRequestKey) return
        const data = (res && res.data) || {}
        this.bucketComposition = data
        this.bucketCache.set(requestKey, data)
      } catch (err) {
        if (seq !== this.bucketRequestSeq || requestKey !== this.bucketRequestKey) return
        this.bucketComposition = null
        if (isCanceledError(err)) return
        this.bucketError = errorMessage(err)
      } finally {
        if (seq === this.bucketRequestSeq && requestKey === this.bucketRequestKey) {
          this.bucketLoading = false
        }
      }
    },
    onDimensionChange (dimension) {
      if (!USAGE_BREAKDOWN_DIMENSIONS.some(item => item.value === dimension)) return
      this.breakdownDimension = dimension
      this.syncRoute()
    },
    onSelectHeatmapRange (patch) {
      this.onFiltersUpdate(patch)
    },
    onRefresh () {
      if (this.isOverviewTab) {
        this.fetchUsage()
        this.fetchHeatmap()
      } else {
        this.observabilityRefreshKey++
      }
    },
    onShiftHeatmapWindow (direction) {
      const today = moment().format('YYYY-MM-DD')
      const base = this.heatmapWindowEnd || today
      const next = moment(base, 'YYYY-MM-DD').add(direction, 'year').format('YYYY-MM-DD')
      this.heatmapWindowEnd = next >= today ? '' : next
    },
    onResetHeatmapWindow () {
      this.heatmapWindowEnd = ''
    },
    async fetchHeatmap () {
      if (!this.manager) return
      const seq = ++this.heatmapSeq
      this.heatmapLoading = true
      this.heatmapError = ''
      const scope = (this.$store && this.$store.getters && this.$store.getters.scope) || ''
      const dateWindow = this.heatmapDateWindow
      const params = {
        ...this.heatmapFilters,
        start: moment(dateWindow.startDate, 'YYYY-MM-DD').startOf('day').utc().format('YYYY-MM-DDTHH:mm:ss[Z]'),
        end: moment(dateWindow.endDate, 'YYYY-MM-DD').endOf('day').utc().format('YYYY-MM-DDTHH:mm:ss[Z]'),
        timezone: this.heatmapTimezone,
        $t: 'usage-heatmap',
      }
      if (scope) params.scope = scope
      try {
        const res = await this.manager.get({ id: 'heatmap', params })
        if (seq !== this.heatmapSeq) return
        this.heatmapData = (res && res.data) || {}
      } catch (err) {
        if (seq !== this.heatmapSeq) return
        if (isCanceledError(err)) return
        this.heatmapData = null
        this.heatmapError = errorMessage(err)
      } finally {
        if (seq === this.heatmapSeq) {
          this.heatmapLoading = false
        }
      }
    },
    async fetchUsage () {
      if (!this.manager) return
      const seq = ++this.requestSeq
      this.loading = true
      this.loadError = ''
      this.truncated = false
      const scope = (this.$store && this.$store.getters && this.$store.getters.scope) || ''
      const timeRange = resolveUsageTimeRange(this.filters)
      this.activeTimeRange = timeRange
      const requestKey = JSON.stringify({
        start: timeRange.start,
        end: timeRange.end,
        api_key_id: this.filters.api_key_id || '',
        model: this.filters.model || '',
        provider: this.filters.provider || '',
        source: this.filters.source || '',
        result: this.filters.result || '',
        auth_index: this.filters.auth_index || '',
        timezone: this.filters.timezone || '',
      })
      const params = buildUsageQueryParams({
        ...this.filters,
        start: timeRange.start,
        end: timeRange.end,
      }, {}, scope)
      if (this.chartMetric === 'tokens') {
        this.fetchTokenBreakdown(timeRange)
      }
      // Main analysis and per-bucket composition share the same endpoint, so
      // they need distinct request keys; otherwise the duplicate-request
      // canceller aborts one of them and leaves stale data on screen.
      const [overviewResult, analysisResult] = await Promise.allSettled([
        this.manager.get({ id: 'overview', params }),
        this.manager.get({ id: 'analysis', params: { ...params, $t: REQUEST_KEY.ANALYSIS_MAIN } }),
      ])
      if (seq !== this.requestSeq) return
      const errors = []
      if (overviewResult.status === 'fulfilled') {
        this.overviewData = (overviewResult.value && overviewResult.value.data) || {}
        this.overviewLoadedKey = requestKey
      } else {
        this.overviewData = null
        this.overviewLoadedKey = ''
        if (!isCanceledError(overviewResult.reason)) {
          errors.push(errorMessage(overviewResult.reason))
        }
      }
      if (analysisResult.status === 'fulfilled') {
        this.analysisData = (analysisResult.value && analysisResult.value.data) || {}
      } else {
        this.analysisData = null
        if (!isCanceledError(analysisResult.reason)) {
          errors.push(errorMessage(analysisResult.reason))
        }
      }
      this.truncated = !!(
        (this.overviewData && this.overviewData.truncated) ||
        (this.analysisData && this.analysisData.truncated)
      )
      this.loadError = errors.length ? errors[0] : ''
      if (seq === this.requestSeq) {
        this.loading = false
      }
    },
  },
}
</script>

<style lang="less" scoped>
.aiproxy-usage-page {
  overflow-x: hidden;
  min-width: 0;
}
</style>
