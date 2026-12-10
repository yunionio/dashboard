import { sizestr } from '@/utils/utils'
import i18n from '@/locales'
import {
  GPU_TYPE_OPTION_MAP,
  ISOLATED_DEVICE_DEV_TYPE_OPTION_MAP,
  ISOLATED_DEVICE_SHARING_MODE_OPTION_MAP,
  getDeviceGpuType,
} from '@Compute/constants'

export function formatForeignHolders (processes) {
  let list = processes
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list)
    } catch (e) {
      return ''
    }
  }
  if (!Array.isArray(list)) return ''
  return list.map(item => {
    if (!item) return ''
    const pid = Number(item.pid)
    const name = item.name || (pid > 0 ? 'process' : '')
    if (!name && !(pid > 0)) return ''
    const shown = name || 'process'
    const memory = Number(item.memory_mb)
    if (memory > 0) return `${shown}(pid=${pid}, ${memory}MiB)`
    return `${shown}(pid=${pid})`
  }).filter(Boolean).join(', ')
}

export function formatGPURuntime (row) {
  const name = ((row && row.runtime_name) || '').trim()
  const version = ((row && row.runtime_version) || '').trim()
  if (!name && !version) return '-'
  const label = name ? name.toUpperCase() : ''
  if (label && version) return `${label} ${version}`
  return label || version
}

export function formatGPUDriverRuntime (row) {
  const driver = ((row && row.driver_version) || '').trim()
  const runtime = formatGPURuntime(row)
  const runtimeText = runtime === '-' ? '' : runtime
  if (driver && runtimeText) return `${driver} / ${runtimeText}`
  return driver || runtimeText || '-'
}

export function formatHostGPUModels (row) {
  const models = row && row.gpu_models
  if (!Array.isArray(models) || !models.length) return '-'
  const parts = models.map(item => {
    if (!item) return ''
    const model = (item.model || '').trim()
    const count = Number(item.count) || 0
    if (!model || count <= 0) return ''
    return `${model} x${count}`
  }).filter(Boolean)
  return parts.length ? parts.join(', ') : '-'
}

export function formatHostGPUDriverRuntimes (row) {
  const runtimes = row && row.gpu_runtimes
  if (!Array.isArray(runtimes) || !runtimes.length) return '-'
  const parts = runtimes.map(item => {
    if (!item) return ''
    const text = formatGPUDriverRuntime(item)
    if (!text || text === '-') return ''
    const vendor = (item.vendor || '').trim()
    if (runtimes.length > 1 && vendor) {
      return `${vendor}: ${text}`
    }
    return text
  }).filter(Boolean)
  return parts.length ? parts.join(', ') : '-'
}

export function formatHostGPU (row) {
  const models = formatHostGPUModels(row)
  const runtimes = formatHostGPUDriverRuntimes(row)
  if (models === '-' && runtimes === '-') return '-'
  if (models === '-') return runtimes
  if (runtimes === '-') return models
  return `${models}\n${runtimes}`
}

export function showsGpuForeignOccupancy (row) {
  const devType = row && row.dev_type
  return devType === 'GPU' || devType === 'GPU-HPC' || devType === 'GPU-VGA'
}

export function foreignOccupiedText (row) {
  if (!showsGpuForeignOccupancy(row)) return '-'
  const occupied = row && row.foreign_occupied === true
  const label = occupied
    ? i18n.t('compute.gpu.foreign_occupied.yes')
    : i18n.t('compute.gpu.foreign_occupied.no')
  if (!occupied) return label
  const holders = formatForeignHolders(row.foreign_processes)
  return holders ? `${label} ${holders}` : label
}

export const getForeignOccupiedColumn = () => {
  return {
    field: 'foreign_occupied',
    title: i18n.t('compute.gpu.foreign_occupied.title'),
    minWidth: 180,
    showOverflow: 'title',
    slots: {
      default: ({ row }, h) => {
        const text = foreignOccupiedText(row)
        return [
          <div class="text-truncate" title={text}>{ text }</div>,
        ]
      },
    },
    formatter: ({ row }) => foreignOccupiedText(row),
  }
}

export const getReserveResourceColumn = () => {
  return {
    field: 'reserved_memory',
    title: i18n.t('compute.text_501'),
    minWidth: 100,
    showOverflow: 'title',
    slots: {
      default: ({ row }, h) => {
        const ret = []
        if (row.reserved_cpu) {
          const config = row.reserved_cpu + 'C' + (row.reserved_memory ? sizestr(row.reserved_memory, 'M', 1024) : '') + (row.reserved_storage ? sizestr(row.reserved_storage, 'M', 1024) : '')
          return ret.concat(<div class='text-truncate' style={{ color: '#53627C' }}>{ config }</div>)
        }
        return ret
      },
    },
  }
}

export const getSharingModeColumn = () => {
  return {
    field: 'sharing_mode',
    title: i18n.t('compute.sharing_mode'),
    minWidth: 100,
    showOverflow: 'title',
    formatter: ({ row }) => {
      return ISOLATED_DEVICE_SHARING_MODE_OPTION_MAP[row.sharing_mode]?.label || row.sharing_mode || '-'
    },
  }
}

export const getGpuTypeColumn = () => {
  return {
    field: 'gpu_type',
    title: i18n.t('compute.pci.gpu_mode'),
    minWidth: 100,
    showOverflow: 'title',
    formatter: ({ row }) => {
      const gpuType = getDeviceGpuType(row)
      return GPU_TYPE_OPTION_MAP[gpuType]?.label || gpuType || '-'
    },
  }
}

export const getMemorySizeColumn = () => {
  return {
    field: 'memory_size',
    title: i18n.t('compute.memory_size'),
    minWidth: 100,
    showOverflow: 'title',
    formatter: ({ row }) => {
      const size = row.memory_size || row.memory_size_mb
      if (!size) return '-'
      return sizestr(size, 'M', 1024)
    },
  }
}

export const getVirtualNumColumn = () => {
  return {
    field: 'virtual_num',
    title: i18n.t('compute.virtual_num'),
    minWidth: 100,
    showOverflow: 'title',
    formatter: ({ row }) => {
      if (row.virtual_num === undefined || row.virtual_num === null || row.virtual_num === '') {
        return '-'
      }
      return row.virtual_num
    },
  }
}

export const getAllocatedCountColumn = () => {
  return {
    field: 'allocated_count',
    title: i18n.t('compute.allocated_count'),
    minWidth: 100,
    showOverflow: 'title',
    formatter: ({ row }) => {
      if (row.allocated_count === undefined || row.allocated_count === null || row.allocated_count === '') {
        return '-'
      }
      return row.allocated_count
    },
  }
}

export const getMemoryAllocatedColumn = () => {
  return {
    field: 'memory_allocated',
    title: i18n.t('compute.memory_allocated'),
    minWidth: 100,
    showOverflow: 'title',
    formatter: ({ row }) => {
      if (!row.memory_allocated && !row.device_memory_size) {
        return '-'
      }
      return sizestr(row.memory_allocated || row.device_memory_size, 'M', 1024)
    },
  }
}

/**
 * vxe-grid 不识别自定义 hidden，需在传入前解析：
 * - 列：任一 row 不隐藏则保留该列
 * - 单元格：当前 row 满足 hidden 时展示 '-'
 */
export const resolveIsolatedDeviceDetailColumns = (columns = [], devices = []) => {
  const list = Array.isArray(devices) ? devices : []
  return columns.filter(col => {
    if (typeof col.hidden === 'function') {
      if (!list.length) return true
      return list.some(row => !col.hidden({ row }))
    }
    return !col.hidden
  }).map(col => {
    if (typeof col.hidden !== 'function') {
      const { hidden, ...rest } = col
      return rest
    }
    const { hidden, formatter, ...rest } = col
    return {
      ...rest,
      formatter: (params) => {
        if (hidden(params)) return '-'
        if (typeof formatter === 'function') return formatter(params)
        return params.cellValue ?? '-'
      },
    }
  })
}

export const getIsolatedDeviceDetailColumns = (vm, devices) => {
  const columns = [
    {
      field: 'name',
      title: i18n.t('compute.text_228'),
      minWidth: 140,
      showOverflow: 'title',
      slots: {
        default: ({ row }) => {
          const id = row.isolated_device_id || row.id
          const name = row.name || row.model || '-'
          if (!id || !vm) return [name]
          return [
            vm.$createElement('side-page-trigger', {
              props: {
                permission: 'isolated_devices_get',
                name: 'GpuSidePage',
                id,
                vm,
              },
            }, [name]),
          ]
        },
      },
    },
    {
      field: 'dev_type',
      title: i18n.t('compute.text_481'),
      minWidth: 100,
      showOverflow: 'title',
      formatter: ({ cellValue, row }) => {
        return ISOLATED_DEVICE_DEV_TYPE_OPTION_MAP[row.dev_type]?.label || row.dev_type || '-'
      },
    },
    {
      field: 'vendor',
      title: i18n.t('compute.isolated_devices.vendor.title'),
      minWidth: 100,
      showOverflow: 'title',
      formatter: ({ row }) => row.vendor || '-',
    },
    {
      field: 'vendor_device_id',
      title: i18n.t('compute.isolated_devices.vendor_device_id.title'),
      minWidth: 120,
      showOverflow: 'title',
      formatter: ({ row }) => row.vendor_device_id || '-',
    },
    {
      field: 'gpu_type',
      title: i18n.t('compute.pci.gpu_mode'),
      minWidth: 100,
      showOverflow: 'title',
      formatter: ({ row }) => {
        const gpuType = getDeviceGpuType(row)
        return GPU_TYPE_OPTION_MAP[gpuType]?.label || gpuType || '-'
      },
    },
    {
      field: 'sharing_mode',
      title: i18n.t('compute.sharing_mode'),
      minWidth: 100,
      showOverflow: 'title',
      formatter: ({ row }) => {
        return ISOLATED_DEVICE_SHARING_MODE_OPTION_MAP[row.sharing_mode]?.label || row.sharing_mode || '-'
      },
    },
    {
      field: 'addr',
      title: 'IP',
      minWidth: 100,
      showOverflow: 'title',
      formatter: ({ row }) => row.ip || row.addr || '-',
    },
    {
      field: 'memory_size',
      title: i18n.t('compute.memory_size'),
      minWidth: 100,
      showOverflow: 'title',
      formatter: ({ row }) => {
        const size = row.memory_size
        if (!size) return '-'
        return sizestr(size, 'M', 1024)
      },
    },
    {
      field: 'device_memory_size',
      title: i18n.t('compute.memory_allocated'),
      minWidth: 100,
      showOverflow: 'title',
      formatter: ({ row }) => {
        const size = row.device_memory_size
        if (!size) return '-'
        return sizestr(size, 'M', 1024)
      },
      hidden: ({ row }) => row.sharing_mode !== 'HAMI',
    },
    {
      field: 'virtual_num',
      title: i18n.t('compute.virtual_num'),
      minWidth: 100,
      showOverflow: 'title',
      formatter: ({ row }) => {
        return row.virtual_num || '-'
      },
    },
    {
      field: 'allocated_count',
      title: i18n.t('compute.allocated_count'),
      minWidth: 100,
      showOverflow: 'title',
      formatter: ({ row }) => {
        return row.allocated_count || '-'
      },
      hidden: ({ row }) => row.sharing_mode === 'HAMI',
    },
    {
      field: 'model',
      title: i18n.t('compute.text_482'),
      minWidth: 140,
      showOverflow: 'title',
      formatter: ({ row }) => row.model || '-',
    },
  ]
  if (!Array.isArray(devices)) return columns
  return resolveIsolatedDeviceDetailColumns(columns, devices)
}
