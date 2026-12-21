<template>
  <div class="request-area-chart">
    <div v-if="chartData && chartData.total >= 0" class="request-summary">
      <div class="request-summary-title">
        <span class="request-summary-label">{{ $t('aice.aiproxy.usage.request_count') }}</span>
        <b class="request-summary-value">{{ totalText }}</b>
      </div>
      <div class="request-legend">
        <span class="request-legend-item">
          <i class="legend-dot legend-dot-area" />
          {{ $t('aice.aiproxy.usage.request_count_short') }}
        </span>
        <span v-if="hasFailures" class="request-legend-item">
          <i class="legend-dot legend-dot-line" />
          {{ $t('aice.aiproxy.usage.failed') }}
        </span>
      </div>
    </div>
    <a-spin :spinning="loading">
      <div v-if="hasData" class="request-chart-wrap">
        <e-chart
          :key="chartKey"
          :dom-id="domId"
          :options="chartOptions"
          :autoresize="true"
          :ignore-auto-label-style="true"
          :chart-style="chartStyle" />
      </div>
      <div v-else class="usage-empty">{{ $t('aice.aiproxy.usage.no_events') }}</div>
    </a-spin>
  </div>
</template>

<script>
import 'echarts/lib/chart/line'
import 'echarts/lib/component/grid'
import 'echarts/lib/component/tooltip'
import 'echarts/lib/component/axisPointer'
import moment from 'moment'
import EChart from '@/components/EChart'
import { resolveUsageTimeRange } from '../constants'
import { buildUsageTrendUPlot } from '../utils/usageChart'
import { formatInt, formatRate } from '../utils/usageFormat'

const HOUR_MS = 60 * 60 * 1000

export default {
  name: 'AiproxyUsageRequestAreaChart',
  components: { EChart },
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
  },
  data () {
    return {
      domId: `aiproxy-request-area-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
      chartStyle: {
        width: '100%',
        height: '300px',
      },
    }
  },
  computed: {
    timeRange () {
      return resolveUsageTimeRange(this.filters)
    },
    chartData () {
      const chart = buildUsageTrendUPlot(this.series, {
        start: this.timeRange.start,
        end: this.timeRange.end,
        fields: [
          { key: 'request_count' },
          { key: 'success_count' },
          { key: 'failure_count' },
        ],
      })
      if (!chart.data.length) return null
      const times = chart.data[0] || []
      const requests = chart.data[1] || []
      const successes = chart.data[2] || []
      const failures = chart.data[3] || []
      const points = times.map((sec, index) => ({
        time: sec * 1000,
        request: Number(requests[index]) || 0,
        success: Number(successes[index]) || 0,
        failure: Number(failures[index]) || 0,
      }))
      const total = points.reduce((sum, item) => sum + item.request, 0)
      return {
        points,
        bucketMs: chart.bucketMs,
        total,
      }
    },
    hasData () {
      return !!(this.chartData && this.chartData.points.length)
    },
    totalText () {
      return formatInt(this.chartData ? this.chartData.total : 0)
    },
    hasFailures () {
      return !!(this.chartData && this.chartData.points.some(point => point.failure > 0))
    },
    chartKey () {
      return `${this.chartData ? this.chartData.points.length : 0}-${this.timeRange.start}-${this.timeRange.end}`
    },
    chartOptions () {
      const data = this.chartData || { points: [], bucketMs: HOUR_MS, total: 0 }
      const isHourly = data.bucketMs <= HOUR_MS
      const points = data.points
      return {
        animation: false,
        grid: { left: 48, right: 20, top: 14, bottom: 32 },
        tooltip: {
          trigger: 'axis',
          axisPointer: {
            type: 'line',
            lineStyle: { color: 'rgba(24, 144, 255, 0.35)' },
          },
          formatter: params => {
            const item = Array.isArray(params) ? params[0] : params
            if (!item) return ''
            const point = points[item.dataIndex]
            if (!point) return ''
            const timeText = isHourly
              ? moment(point.time).format('YYYY-MM-DD HH:mm')
              : moment(point.time).format('YYYY-MM-DD')
            const successRate = point.request > 0 ? formatRate(point.success / point.request) : '-'
            return [
              `<div style="font-weight:600;margin-bottom:4px">${timeText}</div>`,
              `${this.$t('aice.aiproxy.usage.request_count_short')}: ${formatInt(point.request)}`,
              `${this.$t('aice.aiproxy.usage.success')}: ${formatInt(point.success)}`,
              `${this.$t('aice.aiproxy.usage.failed')}: ${formatInt(point.failure)}`,
              `${this.$t('aice.aiproxy.usage.success_rate_short')}: <b>${successRate}</b>`,
            ].join('<br/>')
          },
        },
        xAxis: {
          type: 'time',
          boundaryGap: false,
          axisLine: { lineStyle: { color: '#e8e8e8' } },
          axisTick: { show: false },
          axisLabel: {
            color: '#8c8c8c',
            fontSize: 11,
            hideOverlap: true,
            formatter: value => isHourly ? moment(value).format('HH:mm') : moment(value).format('MM-DD'),
          },
          splitLine: { show: false },
        },
        yAxis: {
          type: 'value',
          min: 0,
          minInterval: 1,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: '#8c8c8c',
            fontSize: 11,
            formatter: value => formatInt(value),
          },
          splitLine: { lineStyle: { color: '#f0f0f0' } },
        },
        series: [
          {
            name: this.$t('aice.aiproxy.usage.request_count_short'),
            type: 'line',
            smooth: 0.3,
            showSymbol: false,
            symbolSize: 6,
            lineStyle: {
              width: 2,
              color: '#1890FF',
            },
            areaStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: 'rgba(24, 144, 255, 0.28)' },
                  { offset: 1, color: 'rgba(24, 144, 255, 0.02)' },
                ],
              },
            },
            emphasis: {
              focus: 'series',
            },
            data: points.map(point => [point.time, point.request]),
          },
          ...(this.hasFailures ? [{
            name: this.$t('aice.aiproxy.usage.failed'),
            type: 'line',
            smooth: 0.3,
            showSymbol: false,
            symbolSize: 5,
            lineStyle: {
              width: 1.2,
              color: '#FF4D4F',
            },
            itemStyle: {
              color: '#FF4D4F',
            },
            areaStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: 'rgba(255, 77, 79, 0.32)' },
                  { offset: 1, color: 'rgba(255, 77, 79, 0.14)' },
                ],
              },
            },
            z: 3,
            emphasis: {
              focus: 'series',
            },
            data: points.map(point => [point.time, point.failure]),
          }] : []),
        ],
      }
    },
  },
}
</script>

<style lang="less" scoped>
.request-area-chart {
  min-width: 0;
}
.request-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin: 12px 0 4px;
  color: rgba(0, 0, 0, 0.65);
  font-size: 14px;
  font-weight: 600;
}
.request-summary-value {
  margin-left: 6px;
  color: rgba(0, 0, 0, 0.85);
}
.request-legend {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  color: rgba(0, 0, 0, 0.65);
  font-size: 12px;
  font-weight: 400;
}
.request-legend-item {
  display: inline-flex;
  align-items: center;
}
.legend-dot {
  display: inline-block;
  margin-right: 6px;
}
.legend-dot-area {
  width: 12px;
  height: 12px;
  border-radius: 2px;
  background: rgba(24, 144, 255, 0.28);
  border: 1px solid #1890FF;
}
.legend-dot-line {
  width: 12px;
  height: 12px;
  border-radius: 2px;
  background: rgba(255, 77, 79, 0.32);
  border: 1px solid #FF4D4F;
}
.request-chart-wrap {
  min-height: 300px;
}
.usage-empty {
  min-height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
</style>
