import { resolveGpuVendorKey } from '@Compute/constants/gpuMonitor'

const VENDOR_MONITOR_FIELDS = {
  nvidia: {
    measurement: 'nvidia_smi',
    utilization: 'utilization_gpu',
    memoryUsed: 'memory_used',
    memoryTotal: 'memory_total',
    temperature: 'temperature_gpu',
    power: 'power_draw',
    graphicsClock: 'clocks_current_graphics',
    memoryClock: 'clocks_current_memory',
  },
  amd: {
    measurement: 'amd_rocm_smi',
    utilization: 'utilization_gpu',
    memoryUsed: 'memory_used',
    memoryTotal: 'memory_total',
    temperature: 'temperature_sensor_edge',
    power: 'power_draw',
  },
  ascend: {
    measurement: 'npu_smi',
    utilization: 'npu_utilization',
    temperature: 'temperature',
    power: 'npu_real_time_power',
  },
  hygon: {
    measurement: 'hysmi',
    utilization: 'utilization_gpu',
    memoryUsed: 'memory_used',
    memoryTotal: 'memory_total',
    temperature: 'temperature_gpu',
    power: 'power_draw',
  },
  iluvatar: {
    measurement: 'ixsmi',
    utilization: 'utilization_gpu',
    memoryUsed: 'memory_used',
    memoryTotal: 'memory_total',
    temperature: 'temperature_gpu',
    power: 'power_draw',
    graphicsClock: 'clocks_current_sm',
    graphicsClockLabel: 'compute.metric.gpu_field.clocks_current_sm',
    memoryClock: 'clocks_current_memory',
  },
  ppu: {
    measurement: 'ppusmi',
    utilization: 'utilization_gpu',
    memoryUsed: 'memory_used',
    memoryTotal: 'memory_total',
    temperature: 'temperature_gpu',
    power: 'power_draw',
    graphicsClock: 'clocks_current_sm',
    graphicsClockLabel: 'compute.metric.gpu_field.clocks_current_sm',
    memoryClock: 'clocks_current_memory',
  },
  mthreads: {
    measurement: 'mthreads_gmi',
    utilization: 'utilization_gpu',
    memoryUsed: 'memory_used',
    memoryTotal: 'memory_total',
    temperature: 'temperature_gpu',
    power: 'power_draw',
    graphicsClock: 'clocks_current_graphics',
    memoryClock: 'clocks_current_memory',
  },
  kunlun: {
    measurement: 'xpusmi',
    utilization: 'utilization_gpu',
    memoryUsed: 'memory_used',
    memoryTotal: 'memory_total',
    temperature: 'temperature_gpu',
    power: 'power_draw',
  },
  vastai: {
    measurement: 'vasmi',
    utilization: 'utilization_gpu',
    temperature: 'temperature_gpu',
    power: 'aic_power',
  },
  biren: {
    measurement: 'brsmi',
    utilization: 'utilization_spc',
    temperature: 'temperature_gpu',
    power: 'power',
    memoryClock: 'clocks_memory',
  },
}

export function resolveGpuMonitorVendorKey (device = {}) {
  let key = resolveGpuVendorKey(device)
  if (!key && String(device.vendor || '').toUpperCase().includes('NVIDIA')) {
    key = 'nvidia'
  }
  return key
}

export function getGpuMonitorVendorConfig (device = {}) {
  const key = resolveGpuMonitorVendorKey(device)
  if (!key) return null
  const fields = VENDOR_MONITOR_FIELDS[key]
  if (!fields) return null
  return { key, fields }
}

export function buildGpuMonitorSource (device = {}) {
  const guestIds = Array.isArray(device.guest_ids) ? device.guest_ids : []
  if (device.sharing_mode !== 'HAMI' && guestIds.length === 1) {
    return {
      kind: 'guest',
      measurementKey: 'baremetal',
      idKey: 'vm_id',
      tagValue: guestIds[0],
      prefix: 'agent_',
      extraTags: [],
    }
  }
  const extraTags = []
  const index = Number(device.index)
  if (Number.isFinite(index) && index >= 0) {
    extraTags.push({ key: 'index', value: String(index), operator: '=' })
  }
  return {
    kind: 'host',
    measurementKey: 'host',
    idKey: 'host_id',
    tagValue: device.host_id,
    prefix: '',
    extraTags,
  }
}

export function sortGpuMonitorConstants (constants = []) {
  const isClock = item => {
    const fields = String(item.seleteItem || '').split(',')
    return fields.some(field => field.indexOf('clocks') !== -1)
  }
  const regular = []
  const clocks = []
  constants.forEach(item => {
    if (isClock(item)) clocks.push(item)
    else regular.push(item)
  })
  return [...regular, ...clocks]
}
