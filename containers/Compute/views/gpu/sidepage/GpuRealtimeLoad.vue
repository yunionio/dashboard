<template>
  <div v-if="tiles.length" class="gpu-realtime-load">
    <div class="gpu-realtime-load-title">{{ $t('compute.gpu.monitor.realtime_load') }}</div>
    <div class="gpu-realtime-load-grid">
      <div v-for="tile in tiles" :key="tile.key" class="gpu-realtime-load-tile">
        <span class="gpu-realtime-load-label">{{ $t(tile.labelKey) }}</span>
        <strong class="gpu-realtime-load-value">{{ formatTile(tile) }}</strong>
      </div>
    </div>
  </div>
</template>

<script>
import { MonitorHelper } from '@/utils/monitor'
import {
  buildGpuMonitorSource,
  getGpuMonitorVendorConfig,
} from './gpuMonitorSource'

export default {
  name: 'GpuRealtimeLoad',
  props: {
    data: {
      type: Object,
      required: true,
    },
  },
  data () {
    return {
      latest: {},
      requestSeq: 0,
      refreshTimer: null,
    }
  },
  computed: {
    device () {
      return this.data || {}
    },
    source () {
      return buildGpuMonitorSource(this.device)
    },
    vendorConfig () {
      return getGpuMonitorVendorConfig(this.device)
    },
    tiles () {
      const config = this.vendorConfig
      const source = this.source
      if (!config || !source.tagValue) return []
      const fields = config.fields
      const measurement = source.prefix + fields.measurement
      const tiles = []
      const addTile = (key, labelKey, format, items) => {
        const queries = items
          .filter(item => item.field)
          .map(item => ({
            key: item.key,
            field: item.field,
            measurement,
          }))
        if (queries.length) {
          tiles.push({ key, labelKey, format, queries })
        }
      }
      addTile('utilization', 'compute.gpu.monitor.utilization', 'percent', [
        { key: 'utilization', field: fields.utilization },
      ])
      addTile('memory', 'compute.gpu.monitor.memory_usage', 'memory', [
        { key: 'memory_used', field: fields.memoryUsed },
        { key: 'memory_total', field: fields.memoryTotal },
      ])
      addTile('temperature', 'compute.gpu.monitor.temperature', 'celsius', [
        { key: 'temperature', field: fields.temperature },
      ])
      addTile('power', 'compute.gpu.monitor.power', 'watt', [
        { key: 'power', field: fields.power },
      ])
      addTile(
        'graphics_clock',
        fields.graphicsClockLabel || 'compute.metric.gpu_field.clocks_current_graphics',
        'mhz',
        [{ key: 'graphics_clock', field: fields.graphicsClock }],
      )
      addTile('memory_clock', 'compute.metric.gpu_field.clocks_current_memory', 'mhz', [
        { key: 'memory_clock', field: fields.memoryClock },
      ])
      return tiles
    },
    queries () {
      return this.tiles.reduce((list, tile) => {
        tile.queries.forEach(item => {
          list.push({ ...item, labelKey: tile.labelKey })
        })
        return list
      }, [])
    },
    deviceKey () {
      const source = this.source
      const config = this.vendorConfig
      const tags = (source.extraTags || []).map(item => `${item.key}=${item.value}`).join(',')
      return `${source.idKey}:${source.tagValue}:${source.measurementKey}:${tags}:${config ? config.key : ''}`
    },
  },
  watch: {
    deviceKey () {
      this.latest = {}
      this.fetchLatest()
    },
  },
  created () {
    this.helper = new MonitorHelper(this.$Manager, this.$store.getters.scope)
  },
  mounted () {
    this.fetchLatest()
    this.refreshTimer = setInterval(() => this.fetchLatest(), 10000)
  },
  beforeDestroy () {
    if (this.refreshTimer) clearInterval(this.refreshTimer)
  },
  methods: {
    async fetchLatest () {
      const source = this.source
      const queries = this.queries
      if (!source.tagValue || !queries.length) {
        this.latest = {}
        return
      }
      const seq = ++this.requestSeq
      try {
        const results = await Promise.all(queries.map(async query => {
          const val = {
            label: this.$t(query.labelKey),
            metric: `${query.measurement}.${query.field}`,
            fromItem: query.measurement,
            seleteItem: query.field,
            as: query.field,
            groupFunc: 'mean',
            groupBy: source.kind === 'guest' ? ['index'] : [],
          }
          const data = await this.helper.fetchData(
            source.tagValue,
            val,
            '5m',
            '1m',
            source.idKey,
            '',
            true,
            source.extraTags,
          )
          return {
            key: query.key,
            value: this.latestValue(data && data.series),
          }
        }))
        if (seq !== this.requestSeq) return
        const latest = {}
        results.forEach(item => {
          if (item.value !== null && item.value !== undefined) {
            latest[item.key] = item.value
          }
        })
        this.latest = latest
      } catch (e) {
        if (seq !== this.requestSeq) return
        this.latest = {}
      }
    },
    latestValue (series) {
      const serie = this.pickSeries(series)
      if (!serie || !Array.isArray(serie.points)) return null
      let latest = null
      let latestTs = -1
      serie.points.forEach(point => {
        if (!Array.isArray(point) || point.length < 2) return
        const value = point[0]
        const ts = Number(point[point.length - 1])
        if (value === null || value === undefined || !Number.isFinite(ts)) return
        if (ts >= latestTs) {
          latestTs = ts
          latest = Number(value)
        }
      })
      return latest
    },
    pickSeries (series) {
      if (!Array.isArray(series) || !series.length) return null
      const index = Number(this.device.index)
      if (Number.isFinite(index) && index >= 0) {
        const matched = series.find(item => item && item.tags && String(item.tags.index) === String(index))
        if (matched) return matched
      }
      return series[0]
    },
    formatTile (tile) {
      if (tile.format === 'memory') {
        const used = this.latest.memory_used
        const total = this.latest.memory_total
        if (used === undefined && total === undefined) return '-'
        const fmt = value => (Number(value) / 1024).toFixed(1) + ' GiB'
        if (used !== undefined && total !== undefined) return `${fmt(used)} / ${fmt(total)}`
        if (used !== undefined) return fmt(used)
        return fmt(total)
      }
      const value = this.latest[tile.queries[0].key]
      if (value === undefined || value === null) return '-'
      if (tile.format === 'percent') return `${Number(value).toFixed(0)}%`
      if (tile.format === 'celsius') return `${Number(value).toFixed(0)} °C`
      if (tile.format === 'watt') return `${Number(value).toFixed(0)} W`
      if (tile.format === 'mhz') return `${Number(value).toFixed(0)} MHz`
      return String(value)
    },
  },
}
</script>

<style lang="less" scoped>
.gpu-realtime-load {
  margin-bottom: 16px;
}
.gpu-realtime-load-title {
  margin-bottom: 8px;
  color: #303133;
  font-size: 14px;
  font-weight: 500;
}
.gpu-realtime-load-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.gpu-realtime-load-tile {
  display: flex;
  flex: 1 1 150px;
  flex-direction: column;
  gap: 6px;
  min-width: 150px;
  padding: 10px 12px;
  background: #f7f8fa;
  border: 1px solid #ebeef5;
  border-radius: 4px;
}
.gpu-realtime-load-label {
  color: #909399;
  font-size: 12px;
}
.gpu-realtime-load-value {
  color: #303133;
  font-size: 18px;
  font-weight: 500;
  line-height: 1.2;
}
</style>
