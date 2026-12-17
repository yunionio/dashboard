<template>
  <div v-if="isHami" class="gpu-memory-distribution">
    <a-alert v-if="distError" type="error" show-icon :message="distError" class="mb-2" />

    <a-spin :spinning="loadingDistribution">
      <div v-if="distribution" class="gpu-memory-panel">
        <div class="gpu-memory-header">
          <div class="gpu-memory-title-main">
            <span>{{ $t('compute.gpu.monitor.memory_distribution') }}</span>
            <a-tag color="blue">{{ distribution.mode }}</a-tag>
          </div>
          <div class="gpu-memory-stats">
            <span>{{ $t('compute.gpu.monitor.capacity') }} <b>{{ formatMiB(distribution.capacity_mb) }}</b></span>
            <span>{{ $t('compute.gpu.monitor.allocated') }} <b>{{ formatMiB(distribution.booked_mb) }}</b></span>
            <span v-if="distribution.measured_used_mb !== null">{{ $t('compute.gpu.monitor.measured_used') }} <b>{{ formatMiB(distribution.measured_used_mb) }}</b></span>
          </div>
        </div>

        <div v-if="distribution.overcommit_mb > 0" class="gpu-memory-notice gpu-memory-notice-warning">
          <a-icon type="exclamation-circle" />
          <span>{{ $t('compute.gpu.monitor.overcommit', { value: formatMiB(distribution.overcommit_mb) }) }}</span>
        </div>

        <div class="gpu-memory-row">
          <span class="gpu-memory-row-label">{{ $t('compute.gpu.monitor.allocation') }}</span>
          <div class="gpu-memory-bar">
            <a-tooltip
              v-for="seg in allocationSegments"
              :key="seg.key"
              :title="seg.tooltip"
              placement="top">
              <span
                class="gpu-memory-seg"
                :style="{ width: seg.width + '%', backgroundColor: seg.color }" />
            </a-tooltip>
            <a-tooltip
              v-if="allocationCapacityMarker !== null"
              :title="capacityTooltip"
              placement="top">
              <i
                class="gpu-memory-capacity-marker"
                :style="{ left: allocationCapacityMarker + '%' }" />
            </a-tooltip>
          </div>
          <span v-if="distribution.unallocated_mb > 0" class="gpu-memory-row-hint">
            {{ $t('compute.gpu.monitor.unallocated') }} {{ formatMiB(distribution.unallocated_mb) }}
          </span>
        </div>

        <div v-if="distribution.measured_used_mb !== null" class="gpu-memory-row">
          <span class="gpu-memory-row-label">{{ $t('compute.gpu.monitor.measured') }}</span>
          <div class="gpu-memory-bar">
            <a-tooltip
              v-for="seg in measuredSegments"
              :key="seg.key"
              :title="seg.tooltip"
              placement="top">
              <span
                class="gpu-memory-seg"
                :style="{ width: seg.width + '%', backgroundColor: seg.color }" />
            </a-tooltip>
          </div>
          <span class="gpu-memory-row-hint">
            <span v-if="distribution.unattributed_used_mb > 0" class="gpu-memory-hint-item">
              {{ $t('compute.gpu.monitor.other_processes') }} {{ formatMiB(distribution.unattributed_used_mb) }}
            </span>
            <span v-if="distribution.measured_free_mb > 0" class="gpu-memory-hint-item">
              {{ $t('compute.gpu.monitor.free') }} {{ formatMiB(distribution.measured_free_mb) }}
            </span>
          </span>
        </div>

        <div v-if="!distribution.per_slice_actual" class="gpu-memory-notice">
          <a-icon type="info-circle" />
          <span>{{ $t('compute.gpu.monitor.per_slice_unsupported') }}</span>
        </div>

        <div v-if="sliceList.length" class="gpu-memory-legend">
          <div v-for="(slice, idx) in sliceList" :key="slice.id" class="gpu-memory-legend-row">
            <span class="gpu-memory-legend-name">
              <i class="gpu-memory-swatch" :style="{ backgroundColor: sliceColor(idx) }" />
              {{ sliceName(slice) }}
            </span>
            <span class="gpu-memory-legend-metric">
              {{ $t('compute.gpu.monitor.claim') }} <b>{{ formatMiB(slice.claim_mb) }}</b>
            </span>
            <span class="gpu-memory-legend-metric">
              {{ $t('compute.gpu.monitor.actual') }} <b>{{ actualText(slice) }}</b>
            </span>
          </div>
        </div>

        <div v-if="hasOtherProcessInfo" class="gpu-memory-other">
          <div v-if="foreignProcesses.length" class="gpu-memory-external">
            <div class="gpu-memory-other-title">{{ $t('compute.gpu.monitor.external_processes') }}</div>
            <div v-for="(proc, idx) in foreignProcesses" :key="`${proc.pid}-${proc.name}-${idx}`" class="gpu-memory-other-row">
              <span class="gpu-memory-other-name">{{ proc.name || 'process' }}<template v-if="proc.pid > 0"> (pid={{ proc.pid }})</template></span>
              <span class="gpu-memory-other-memory">{{ proc.memory_mb > 0 ? formatMiB(proc.memory_mb) : '-' }}</span>
            </div>
          </div>
          <div v-if="distribution.unattributed_used_mb > 0" class="gpu-memory-other-row gpu-memory-other-summary">
            <span class="gpu-memory-other-name">{{ $t('compute.gpu.monitor.other_processes') }}</span>
            <span class="gpu-memory-other-memory">{{ formatMiB(distribution.unattributed_used_mb) }}</span>
          </div>
        </div>
      </div>
    </a-spin>
  </div>
</template>

<script>
const SLICE_COLORS = ['#409EFF', '#13C2C2', '#9254DE', '#597EF7', '#F759AB', '#36CFC9', '#FFA940', '#73D13D']
const OTHER_COLOR = '#909399'
const FREE_COLOR = '#E4E7ED'

export default {
  name: 'GpuMemoryDistribution',
  props: {
    resId: {
      type: String,
    },
    data: {
      type: Object,
      required: true,
    },
  },
  data () {
    return {
      loadingDistribution: false,
      distError: '',
      distribution: null,
      distSeq: 0,
      refreshTimer: null,
      colors: {
        unattributed: OTHER_COLOR,
        free: FREE_COLOR,
      },
    }
  },
  computed: {
    deviceId () {
      return this.resId || (this.data && this.data.id)
    },
    isHami () {
      return Boolean(this.data && this.data.sharing_mode === 'HAMI')
    },
    foreignProcesses () {
      let list = this.data && this.data.foreign_processes
      if (typeof list === 'string') {
        try {
          list = JSON.parse(list)
        } catch (e) {
          return []
        }
      }
      if (!Array.isArray(list)) return []
      return list
        .filter(item => item && (Number(item.pid) > 0 || item.name))
        .map(item => ({
          pid: Number(item.pid) || 0,
          name: item.name || '',
          memory_mb: Number(item.memory_mb) || 0,
        }))
    },
    hasOtherProcessInfo () {
      return this.foreignProcesses.length > 0 ||
        Boolean(this.distribution && this.distribution.unattributed_used_mb > 0)
    },
    sliceList () {
      const dist = this.distribution
      if (!dist || !Array.isArray(dist.slices)) return []
      return dist.slices
    },
    allocationSegments () {
      const dist = this.distribution
      if (!dist) return []
      const segments = []
      const total = Math.max(dist.capacity_mb, dist.booked_mb, 1)
      this.sliceList.forEach((slice, idx) => {
        if (slice.claim_mb > 0) {
          segments.push({
            key: 'claim-' + slice.id,
            width: (slice.claim_mb / total) * 100,
            color: this.sliceColor(idx),
            tooltip: this.$t('compute.gpu.monitor.tip_allocation', {
              name: this.sliceName(slice),
              claim: this.formatMiB(slice.claim_mb),
              actual: this.actualText(slice),
            }),
          })
        }
      })
      if (dist.unallocated_mb > 0) {
        segments.push({
          key: 'unallocated',
          width: (dist.unallocated_mb / total) * 100,
          color: FREE_COLOR,
          tooltip: this.$t('compute.gpu.monitor.tip_unallocated', {
            value: this.formatMiB(dist.unallocated_mb),
          }),
        })
      }
      return segments
    },
    allocationCapacityMarker () {
      const dist = this.distribution
      if (!dist || dist.overcommit_mb <= 0) return null
      const total = Math.max(dist.capacity_mb, dist.booked_mb, 1)
      return (dist.capacity_mb / total) * 100
    },
    capacityTooltip () {
      const dist = this.distribution
      if (!dist) return ''
      return this.$t('compute.gpu.monitor.tip_capacity', {
        capacity: this.formatMiB(dist.capacity_mb),
        overcommit: this.formatMiB(dist.overcommit_mb),
      })
    },
    measuredSegments () {
      const dist = this.distribution
      if (!dist || dist.measured_used_mb === null) return []
      const segments = []
      const total = Math.max(dist.capacity_mb, dist.measured_used_mb, 1)
      this.sliceList.forEach((slice, idx) => {
        if (slice.actual_used_mb !== null && slice.actual_used_mb > 0) {
          segments.push({
            key: 'actual-' + slice.id,
            width: (slice.actual_used_mb / total) * 100,
            color: this.sliceColor(idx),
            tooltip: this.$t('compute.gpu.monitor.tip_measured', {
              name: this.sliceName(slice),
              actual: this.formatMiB(slice.actual_used_mb),
            }),
          })
        }
      })
      if (dist.unattributed_used_mb > 0) {
        segments.push({
          key: 'unattributed',
          width: (dist.unattributed_used_mb / total) * 100,
          color: OTHER_COLOR,
          tooltip: this.$t('compute.gpu.monitor.tip_unattributed', {
            value: this.formatMiB(dist.unattributed_used_mb),
          }),
        })
      }
      if (dist.measured_free_mb > 0) {
        segments.push({
          key: 'free',
          width: (dist.measured_free_mb / total) * 100,
          color: FREE_COLOR,
          tooltip: this.$t('compute.gpu.monitor.tip_free', {
            value: this.formatMiB(dist.measured_free_mb),
          }),
        })
      }
      return segments
    },
  },
  watch: {
    deviceId () {
      this.handleDeviceChange()
    },
    isHami () {
      this.handleDeviceChange()
    },
  },
  mounted () {
    this.handleDeviceChange()
    this.refreshTimer = setInterval(() => {
      if (this.isHami && !this.loadingDistribution) this.fetchDistribution()
    }, 30000)
  },
  beforeDestroy () {
    if (this.refreshTimer) clearInterval(this.refreshTimer)
  },
  methods: {
    handleDeviceChange () {
      this.distError = ''
      if (!this.isHami || !this.deviceId) {
        this.distribution = null
        return
      }
      this.fetchDistribution()
    },
    async fetchDistribution () {
      const id = this.deviceId
      if (!id || !this.isHami) return
      const seq = ++this.distSeq
      this.loadingDistribution = true
      this.distError = ''
      try {
        const res = await new this.$Manager('isolated_devices').getSpecific({
          id,
          spec: 'memory-distribution',
        })
        if (seq !== this.distSeq) return
        const dist = res.data && res.data.distribution
        this.distribution = dist
          ? { ...dist, slices: Array.isArray(dist.slices) ? dist.slices : [] }
          : null
      } catch (e) {
        if (seq !== this.distSeq) return
        this.distribution = null
        this.distError = this.$t('compute.gpu.monitor.distribution_load_failed')
      } finally {
        if (seq === this.distSeq) this.loadingDistribution = false
      }
    },
    sliceColor (idx) {
      if (idx >= 0 && idx < SLICE_COLORS.length) return SLICE_COLORS[idx]
      return OTHER_COLOR
    },
    sliceName (slice) {
      if (slice.kind === 'other') return this.$t('compute.gpu.monitor.other_workloads')
      return slice.name || slice.id
    },
    actualText (slice) {
      if (slice.actual_used_mb !== null && slice.actual_used_mb !== undefined) return this.formatMiB(slice.actual_used_mb)
      if (!this.distribution || !this.distribution.per_slice_actual) return this.$t('compute.gpu.monitor.actual_unavailable')
      return this.$t('compute.gpu.monitor.actual_no_data')
    },
    formatMiB (mb) {
      const val = Number(mb || 0)
      return (val / 1024).toFixed(1) + ' GiB'
    },
  },
}
</script>

<style lang="less" scoped>
.gpu-memory-distribution {
  margin-bottom: 16px;
}
.gpu-memory-panel {
  width: 100%;
  padding: 14px 16px;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 4px;
}
.gpu-memory-header {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
}
.gpu-memory-title-main {
  display: flex;
  align-items: center;
  color: #303133;
  font-size: 14px;
  font-weight: 500;
}
.gpu-memory-title-main .ant-tag {
  margin-left: 8px;
}
.gpu-memory-stats {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-left: auto;
  color: #606266;
  font-size: 12px;
}
.gpu-memory-stats b {
  color: #303133;
  font-weight: 500;
}
.gpu-memory-notice {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-bottom: 8px;
  color: #909399;
  font-size: 12px;
  line-height: 18px;
}
.gpu-memory-notice .anticon {
  margin-top: 2px;
}
.gpu-memory-notice-warning {
  color: #e6a23c;
}
.gpu-memory-row {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.gpu-memory-row-label {
  width: 48px;
  flex: none;
  color: #606266;
  font-size: 12px;
}
.gpu-memory-bar {
  position: relative;
  display: flex;
  flex: 1;
  height: 16px;
  overflow: hidden;
  background: #f5f7fa;
  border-radius: 8px;
}
.gpu-memory-seg {
  display: block;
  height: 100%;
  min-width: 2px;
  cursor: pointer;
}
.gpu-memory-seg:hover {
  opacity: 0.85;
}
.gpu-memory-capacity-marker {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 0;
  border-left: 2px dashed #f56c6c;
}
.gpu-memory-row-hint {
  width: 170px;
  flex: none;
  padding-left: 12px;
  color: #909399;
  font-size: 12px;
  text-align: right;
  white-space: nowrap;
}
.gpu-memory-hint-item + .gpu-memory-hint-item {
  margin-left: 10px;
}
.gpu-memory-legend {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid #f0f2f5;
  font-size: 12px;
}
.gpu-memory-legend-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 0;
  color: #606266;
}
.gpu-memory-legend-name {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: #303133;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.gpu-memory-legend-metric {
  width: 150px;
  flex: none;
  text-align: right;
  white-space: nowrap;
}
.gpu-memory-legend-metric b {
  color: #303133;
  font-weight: 500;
}
.gpu-memory-swatch {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 6px;
  vertical-align: middle;
  border-radius: 2px;
}
.gpu-memory-other {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid #f0f2f5;
  font-size: 12px;
}
.gpu-memory-other-title {
  margin-bottom: 4px;
  color: #909399;
}
.gpu-memory-other-row {
  display: flex;
  align-items: center;
  padding: 3px 0;
  color: #606266;
}
.gpu-memory-other-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.gpu-memory-other-memory {
  width: 120px;
  flex: none;
  color: #303133;
  text-align: right;
}
.gpu-memory-other-summary {
  color: #909399;
}
.gpu-memory-other-summary .gpu-memory-other-memory {
  color: #606266;
}
</style>
