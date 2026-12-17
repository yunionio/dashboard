<template>
  <div>
    <gpu-memory-distribution
      v-if="showMonitor && isAcceleratorData"
      :data="data" />
    <detail
      :on-manager="onManager"
      :data="data"
      :base-info="baseInfo"
      :extra-info="extraInfo" />
  </div>
</template>

<script>
import WindowsMixin from '@/mixins/windows'
import { isAcceleratorDevType } from '@Compute/constants'
import GpuMemoryDistribution from './GpuMemoryDistribution'
import {
  getReserveResourceColumn,
  getSharingModeColumn,
  getMemorySizeColumn,
  getVirtualNumColumn,
  getAllocatedCountColumn,
  getMemoryAllocatedColumn,
  formatForeignHolders,
  formatGPUDriverRuntime,
  showsGpuForeignOccupancy,
} from '../utils/columns'

export default {
  name: 'GpuDetail',
  components: {
    GpuMemoryDistribution,
  },
  mixins: [WindowsMixin],
  props: {
    data: {
      type: Object,
      required: true,
    },
    onManager: {
      type: Function,
      required: true,
    },
    showMonitor: {
      type: Boolean,
      default: false,
    },
  },
  data () {
    const gpuExtraInfo = []
    if (this.data.dev_type === 'GPU' || this.data.dev_type === 'NPU') {
      gpuExtraInfo.push(
        {
          title: this.$t('compute.gpu.gpu_arch.title'),
          field: 'gpu_arch',
        },
        {
          title: this.$t('compute.gpu.gpu_chip.title'),
          field: 'gpu_chip',
        },
        {
          title: this.$t('compute.gpu.manage_tool.title'),
          field: 'manage_tool',
        },
        {
          title: this.$t('compute.gpu.vector_peak_precision.title'),
          field: 'vector_peak_precision',
        },
        {
          title: this.$t('compute.gpu.matrix_peak_precision.title'),
          field: 'matrix_peak_precision',
        },
        {
          title: this.$t('compute.gpu.fp16_tflops.title'),
          field: 'fp16_tflops',
        },
        {
          title: this.$t('compute.gpu.tdp_w.title'),
          field: 'tdp_w',
        },
        {
          title: this.$t('compute.gpu.memory_type.title'),
          field: 'memory_type',
        },
        {
          title: this.$t('compute.gpu.memory_bus_bit.title'),
          field: 'memory_bus_bit',
        },
        {
          title: this.$t('compute.gpu.bandwidth_gb_s.title'),
          field: 'bandwidth_gb_s',
        },
        {
          title: this.$t('compute.gpu.form_factor.title'),
          field: 'form_factor',
        },
        {
          title: this.$t('compute.gpu.interconnect.title'),
          field: 'interconnect',
        },
        {
          title: this.$t('compute.gpu.interconnect_bandwidth_gbs.title'),
          field: 'interconnect_bandwidth_gb_s',
          formatter: ({ row }) => {
            if (row.interconnect) {
              return row.interconnect_bandwidth_gb_s || '-'
            }
            return '-'
          },
        },
      )
    }
    return {
      baseInfo: [
        {
          field: 'model',
          title: this.$t('compute.text_482'),
        },
        {
          field: 'dev_type',
          title: this.$t('compute.text_481'),
        },
        {
          field: 'vendor',
          title: this.$t('compute.isolated_devices.vendor.title'),
        },
        {
          field: 'vendor_device_id',
          title: this.$t('compute.isolated_devices.vendor_device_id.title'),
        },
        {
          field: 'index',
          title: this.$t('compute.gpu.index.title'),
          hidden: (row) => !isAcceleratorDevType(row.dev_type),
          formatter: ({ row }) => (Number(row.index) >= 0 ? row.index : '-'),
        },
        {
          field: 'addr',
          title: this.$t('compute.gpu.pci_addr.title'),
          formatter: ({ row }) => row.addr || '-',
        },
        {
          field: 'device_path',
          title: this.$t('compute.isolated_devices.device_path.title'),
          formatter: ({ row }) => row.device_path || '-',
        },
        {
          field: 'card_path',
          title: this.$t('compute.gpu.card_path.title'),
          hidden: (row) => !row.card_path,
          formatter: ({ row }) => row.card_path,
        },
        {
          field: 'render_path',
          title: this.$t('compute.gpu.render_path.title'),
          hidden: (row) => !row.render_path,
          formatter: ({ row }) => row.render_path,
        },
        {
          field: 'driver_version',
          title: this.$t('compute.gpu.driver_runtime.title'),
          hidden: (row) => !isAcceleratorDevType(row.dev_type),
          formatter: ({ row }) => formatGPUDriverRuntime(row),
        },
        {
          field: 'host',
          title: this.$t('compute.text_484'),
          slots: {
            default: ({ row }) => {
              return [
                <side-page-trigger onTrigger={ () => this.handleOpenSidepage(row) } id={row.host_id}>{ row.host }</side-page-trigger>,
              ]
            },
          },
        },
        {
          field: 'guest',
          title: this.$t('compute.associated_instances'),
          formatter: function ({ row }) {
            return (row.guest || []).join(',')
          },
        },
        {
          field: 'foreign_occupied',
          title: this.$t('compute.gpu.foreign_occupied.title'),
          hidden: (row) => !showsGpuForeignOccupancy(row),
          formatter: ({ row }) => {
            return row.foreign_occupied === true
              ? this.$t('compute.gpu.foreign_occupied.yes')
              : this.$t('compute.gpu.foreign_occupied.no')
          },
        },
        {
          field: 'foreign_processes',
          title: this.$t('compute.gpu.foreign_processes.title'),
          hidden: (row) => !showsGpuForeignOccupancy(row) || row.foreign_occupied !== true,
          formatter: ({ row }) => formatForeignHolders(row.foreign_processes) || '-',
        },
        getReserveResourceColumn(),
        {
          ...getSharingModeColumn(),
          hidden: (row) => !isAcceleratorDevType(row.dev_type),
        },
        {
          ...getMemorySizeColumn(),
          hidden: (row) => !isAcceleratorDevType(row.dev_type),
        },
        {
          ...getMemoryAllocatedColumn(),
          hidden: (row) => row.sharing_mode !== 'HAMI',
        },
        {
          ...getVirtualNumColumn(),
        },
        {
          ...getAllocatedCountColumn(),
          hidden: (row) => row.sharing_mode === 'HAMI',
        },
      ],
      extraInfo: gpuExtraInfo.length
        ? [{
          title: this.$t('compute.text_497'),
          items: gpuExtraInfo,
        }]
        : null,
    }
  },
  computed: {
    isAcceleratorData () {
      return isAcceleratorDevType(this.data.dev_type)
    },
  },
  methods: {
    handleOpenSidepage (row) {
      this.initSidePageTab('host-detail')
      this.sidePageTriggerHandle(this, 'HostSidePage', {
        id: row.host_id,
        resource: 'hosts',
        getParams: this.getParam,
      }, {
        list: this.list,
      })
    },
  },
}
</script>
