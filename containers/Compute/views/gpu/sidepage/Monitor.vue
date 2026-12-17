<template>
  <div class="gpu-monitor">
    <gpu-realtime-load v-if="monitorConstants.length && monitorResId" :data="data" />
    <base-monitor
      v-if="monitorConstants.length && monitorResId"
      :key="monitorKey"
      :data="data"
      :constants="monitorConstants"
      :res-id="monitorResId"
      :id-key="monitorIdKey"
      :extra-tags="monitorExtraTags" />
    <a-empty v-else :description="$t('compute.gpu.monitor.no_data')" />
  </div>
</template>

<script>
import BaseMonitor from '@Compute/sections/monitor/BaseMonitor'
import { buildGpuMonitorOpts } from '@Compute/constants/gpuMonitor'
import GpuRealtimeLoad from './GpuRealtimeLoad'
import {
  buildGpuMonitorSource,
  getGpuMonitorVendorConfig,
  sortGpuMonitorConstants,
} from './gpuMonitorSource'

export default {
  name: 'GpuMonitor',
  components: {
    BaseMonitor,
    GpuRealtimeLoad,
  },
  props: {
    resId: {
      type: String,
    },
    data: {
      type: Object,
      required: true,
    },
  },
  computed: {
    device () {
      return this.data || {}
    },
    monitorSource () {
      return buildGpuMonitorSource(this.device)
    },
    monitorVendorConfig () {
      return getGpuMonitorVendorConfig(this.device)
    },
    monitorConstants () {
      if (!this.monitorVendorConfig) return []
      const constants = buildGpuMonitorOpts(
        this.monitorSource.measurementKey,
        [this.monitorVendorConfig.key],
      )
      return sortGpuMonitorConstants(constants)
    },
    monitorResId () {
      return this.monitorSource.tagValue
    },
    monitorIdKey () {
      return this.monitorSource.idKey
    },
    monitorExtraTags () {
      return this.monitorSource.extraTags
    },
    monitorKey () {
      const tags = (this.monitorExtraTags || []).map(item => `${item.key}=${item.value}`).join(',')
      const vendorKey = this.monitorVendorConfig ? this.monitorVendorConfig.key : ''
      return `${this.monitorIdKey}:${this.monitorResId}:${vendorKey}:${tags}`
    },
  },
}
</script>

<style lang="less" scoped>
.gpu-monitor {
  padding: 4px 0;
}
</style>
