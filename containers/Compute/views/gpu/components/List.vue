<template>
  <page-list
    :list="list"
    :columns="templateListColumns || columns"
    :showSearchbox="showSearchbox"
    :showGroupActions="showGroupActions"
    :show-single-actions="showGpuSingleActions"
    :hide-rowselect="isProjectMode || showBaremetalIsolatedDevices"
    :show-page="!isTemplate"
    :group-actions="getFinalGroupActions(groupActions)"
    :single-actions="getFinalSingleActions(singleActions)"
    :export-data-options="exportDataOptions"
    :tableOverviewIndexs="gpuTableOverviewIndexs" />
</template>

<script>
import * as R from 'ramda'
import { mapGetters } from 'vuex'
// import { isUpdatableGpuType } from '@Compute/constants'
import { getNameFilter, getRegionFilter, getDescriptionFilter } from '@/utils/common/tableFilter'
import { sizeToDesignatedUnit } from '@/utils/utils'
import expectStatus from '@/constants/expectStatus'
import WindowsMixin from '@/mixins/windows'
import ListMixin from '@/mixins/list'
import GlobalSearchMixin from '@/mixins/globalSearch'
import ResTemplateListMixin from '@/mixins/resTemplateList'
import { acceleratorDevTypeFilter } from '@Compute/constants'
import { getServerGpuBinds } from '../utils/index'
import SingleActionsMixin from '../mixins/singleActions'
import ColumnsMixin from '../mixins/columns'

export default {
  name: 'GpuList',
  mixins: [WindowsMixin, ListMixin, GlobalSearchMixin, ColumnsMixin, SingleActionsMixin, ResTemplateListMixin],
  props: {
    id: String,
    getParams: {
      type: [Function, Object],
    },
    gpuResource: String,
    data: Object, // guest data
    resId: String,
    probeHostDevices: Boolean,
    hiddenActionKeys: Array,
    showBaremetalIsolatedDevices: Boolean,
    deviceScope: String,
    /** 虚拟机详情-透传设备列表：保留「更新GPU模式」为行首操作 */
    guestVmPassthroughListActions: {
      type: Boolean,
      default: false,
    },
  },
  data () {
    const filter = {}
    if (!this.inBaseSidePage) {
      if (this.$route.query.id) {
        filter.id = [this.$route.query.id]
      }
      if (this.$route.query.hasOwnProperty('is_associated')) {
        filter.is_associated = [this.$route.query.is_associated]
      }
    }
    return {
      list: this.$list.createList(this, {
        ctx: this,
        id: this.id,
        resource: this.gpuResource || 'isolated_devices',
        getParams: this.getParam,
        genParamsCb: this.genBaremetalParams,
        filter,
        isTemplate: this.isTemplate,
        templateLimit: this.templateLimit,
        filterOptions: {
          id: {
            label: this.$t('table.title.id'),
          },
          name: getNameFilter(),
          description: getDescriptionFilter(),
          dev_type: {
            label: this.$t('compute.text_481'),
            dropdown: true,
            multiple: true,
            distinctField: {
              type: 'field',
              key: 'dev_type',
            },
          },
          model: {
            label: this.$t('compute.text_482'),
            dropdown: true,
            multiple: true,
            distinctField: {
              type: 'field',
              key: 'model',
            },
          },
          vendor: {
            label: this.$t('compute.isolated_devices.vendor.title'),
            dropdown: true,
            multiple: true,
            items: [
              { label: 'NVIDIA', key: 'NVIDIA' },
              { label: 'AMD', key: 'AMD' },
              { label: 'ASCEND', key: 'ASCEND' },
              { label: 'HYGON', key: 'HYGON' },
              { label: 'INTEL', key: 'INTEL' },
              { label: 'KUNLUNXIN', key: 'KUNLUNXIN' },
              { label: 'ILUVATAR', key: 'ILUVATAR' },
              { label: 'MTHREADS', key: 'MTHREADS' },
              { label: 'THEAD', key: 'THEAD' },
              { label: 'META', key: 'META' },
              { label: 'VASTAITECH', key: 'VASTAITECH' },
              { label: 'BIREN', key: 'BIREN' },
              { label: 'CAMBRICON', key: 'CAMBRICON' },
              { label: 'ENFLAME', key: 'ENFLAME' },
            ],
          },
          vendor_device_id: {
            label: this.$t('compute.isolated_devices.vendor_device_id.title'),
            dropdown: true,
            multiple: true,
            distinctField: {
              type: 'field',
              key: 'vendor_device_id',
            },
          },
          addr: {
            label: 'PCI ADDR',
            dropdown: true,
            multiple: true,
            distinctField: {
              type: 'field',
              key: 'addr',
            },
          },
          device_path: {
            label: this.$t('compute.isolated_devices.device_path.title'),
            dropdown: true,
            multiple: true,
            distinctField: {
              type: 'field',
              key: 'device_path',
            },
          },
          numa_node: {
            label: 'NUMA',
            dropdown: true,
            multiple: true,
            distinctField: {
              type: 'field',
              key: 'numa_node',
            },
          },
          guest: {
            label: this.$t('compute.text_483', [this.$t('dictionary.server')]),
            filter: true,
            jointFilter: true,
            formatter: val => {
              return `servers.id(guest_id).name.contains("${val}")`
            },
          },
          foreign_occupied: {
            label: this.$t('compute.gpu.foreign_occupied.title'),
            dropdown: true,
            hidden: () => this.deviceScope === 'passthrough',
            items: [
              { label: this.$t('compute.gpu.foreign_occupied.yes'), key: 'true' },
              { label: this.$t('compute.gpu.foreign_occupied.no'), key: 'false' },
            ],
          },
          is_associated: {
            label: this.$t('network.is_associated'),
            dropdown: true,
            items: [
              { label: this.$t('network.associated'), key: 'true' },
              { label: this.$t('network.un_associated'), key: 'false' },
            ],
            filter: true,
            formatter: (val) => {
              return val[0] === 'true' ? 'guest_id.isnotempty()' : 'guest_id.isnullorempty()'
            },
          },
          host: {
            label: this.$t('compute.text_484'),
            filter: true,
            jointFilter: true,
            formatter: val => {
              return `hosts.id(host_id).name.contains("${val}")`
            },
          },
          region: getRegionFilter(),
          zone: {
            label: this.$t('dictionary.zone'),
          },
        },
        steadyStatus: {
          guest_status: (row) => {
            const { guest_status } = row
            if (guest_status === undefined || guest_status === null || guest_status === '') return false
            const statuses = Array.isArray(guest_status) ? guest_status : [guest_status]
            const validStatuses = Object.values(expectStatus.server).flat()
            return statuses.some(status => !validStatuses.includes(status) && !/fail/.test(status))
          },
        },
      }),
      groupActions: [
        {
          label: this.$t('compute.text_485', [this.$t('dictionary.server')]),
          permission: 'server_perform_detach_isolated_device',
          action: () => {
            this.createDialog('DetachGpuDialog', {
              data: this.list.selectedItems,
              columns: this.columns,
              title: this.$t('compute.text_485', [this.$t('dictionary.server')]),
              name: this.$t('compute.text_113'),
              refresh: this.refresh,
              devices: this.list.selectedItems,
              binds: getServerGpuBinds(this.list.selectedItems, this.gpuResource || 'isolated_devices'),
            })
          },
          meta: () => {
            const item = this.list.selectedItems
            if (item.length <= 0) {
              return {
                validate: false,
                tooltip: this.$t('compute.text_486'),
              }
            }
            const someNicDevice = item.some(v => v.dev_type === 'NIC')
            if (someNicDevice) {
              return {
                validate: !someNicDevice,
                tooltip: this.$t('compute.sriov_device_nic_notsupport'),
              }
            }
            if (this.gpuResource) {
              const status = this.data?.status
              const noValidateGuestStatus = item.some(v => v.host_type !== 'container') && status !== 'ready' && status !== 'running' && status !== 'unknown'
              const noValidateContainerStatus = item.some(v => v.host_type === 'container') && status !== 'ready' && status !== 'unknown'
              if (noValidateGuestStatus) {
                return {
                  validate: false,
                  tooltip: this.$t('compute.text_489', [this.$t('dictionary.server')]),
                }
              }
              if (noValidateContainerStatus) {
                return {
                  validate: false,
                  tooltip: this.$t('compute.text_489_1', [this.$t('compute.text_113')]),
                }
              }
              return { validate: true }
            }
            const isGuestStatusInvalid = (statuses) => {
              const list = Array.isArray(statuses) ? statuses : [statuses]
              return list.some(s => s !== 'ready' && s !== 'running' && s !== 'unknown')
            }
            const isContainerStatusInvalid = (statuses) => {
              const list = Array.isArray(statuses) ? statuses : [statuses]
              return list.some(s => s !== 'ready' && s !== 'unknown')
            }
            const noValidateGuestStatus = item.some(v => v.host_type !== 'container' && isGuestStatusInvalid(v.guest_status))
            const noValidateContainerStatus = item.some(v => v.host_type === 'container' && isContainerStatusInvalid(v.guest_status))
            const validateGuest = item.every(v => Array.isArray(v.guest) ? v.guest.length > 0 : !!v.guest)
            if (!validateGuest) {
              return {
                validate: false,
                tooltip: this.$t('compute.text_487', [this.$t('dictionary.server')]),
              }
            }
            if (noValidateGuestStatus) {
              return {
                validate: false,
                tooltip: this.$t('compute.text_489', [this.$t('dictionary.server')]),
              }
            }
            if (noValidateContainerStatus) {
              return {
                validate: false,
                tooltip: this.$t('compute.text_489_1', [this.$t('compute.text_113')]),
              }
            }
            return { validate: true }
          },
        },
        {
          key: 'SetReserveResource',
          label: this.$t('compute.text_490'),
          permission: 'isolated_devices_update',
          action: () => {
            this.createDialog('SetReserveResourceDialog', {
              onManager: this.onManager,
              data: this.list.selectedItems,
              columns: this.columns,
              refresh: this.refresh,
            })
          },
          meta: () => {
            const item = this.list.selectedItems
            if (item.length <= 0) {
              return {
                validate: false,
                tooltip: this.$t('compute.text_491'),
              }
            }
            let otherType = ''
            item.map(obj => {
              if (obj.dev_type && obj.dev_type.indexOf('GPU') === -1) {
                otherType = obj.dev_type
              }
            })
            if (otherType) {
              return {
                validate: false,
                tooltip: this.$t('compute.text_1398', [otherType]),
              }
            }
            return {
              validate: true,
            }
          },
        },
        {
          key: 'UpdateDeviceType',
          label: this.$t('gpu.device_type.update'),
          action: obj => {
            this.createDialog('UpdateDeviceTypeDialog', {
              data: this.list.selectedItems,
              columns: this.columns,
              refresh: this.refresh,
            })
          },
          meta: obj => {
            const ret = { validate: true }
            const isSelected = this.list.selectedItems?.length > 0
            if (!isSelected) {
              ret.validate = false
              ret.tooltip = this.$t('gpu.device_type.update.tooltip')
              return ret
            }
            const isAllGPU = this.list.selectedItems.every(o => o.dev_type.indexOf('GPU') !== -1)
            if (!isAllGPU) {
              ret.validate = false
              ret.tooltip = this.$t('gpu.device_type.gpu.tooltip')
              return ret
            }
            // const isGpuHpcOrVga = this.list.selectedItems.every(o => isUpdatableGpuType(o))
            // if (!isGpuHpcOrVga) {
            //   ret.validate = false
            //   ret.tooltip = this.$t('gpu.device_type.tooltip.check_hpc_vga_gpu')
            //   return ret
            // }
            return ret
          },
        },
        {
          label: this.$t('compute.host_probe_isolated_devices'),
          permission: 'hosts_perform_probe_isolated_devices',
          action: () => {
            this.updateHostProbeIsolatedDevices()
          },
          hidden: () => !this.probeHostDevices,
        },
      ],
    }
  },
  computed: {
    ...mapGetters(['isProjectMode']),
    exportDataOptions () {
      return {
        downloadType: 'local',
        items: this.columns,
        title: this.$t('compute.text_113'),
      }
    },
    showGpuSingleActions () {
      return !this.isTemplate && !this.isProjectMode && !this.showBaremetalIsolatedDevices
    },
    gpuTableOverviewIndexs () {
      if (this.deviceScope !== 'gpu') return []
      const totals = this.list?.totals || {}
      const items = []
      if (totals.total_fp16_tflops !== undefined && totals.total_fp16_tflops !== null) {
        items.push({
          key: this.$t('compute.gpu.total_fp16_tflops'),
          value: `${totals.total_fp16_tflops} TFLOPS`,
          order: 1,
        })
      }
      if (totals.total_mem_mb !== undefined && totals.total_mem_mb !== null) {
        items.push({
          key: this.$t('compute.gpu.total_mem'),
          value: sizeToDesignatedUnit(totals.total_mem_mb, 'M', 'G', 1024),
          order: 2,
        })
      }
      if (totals.total_tdp_w !== undefined && totals.total_tdp_w !== null) {
        items.push({
          key: this.$t('compute.gpu.total_tdp_w'),
          value: `${totals.total_tdp_w} W`,
          order: 3,
        })
      }
      return items
    },
  },
  created () {
    this.$bus.$on('gpu-sidepage-refresh', () => {
      this.list.refresh()
    })
    this.init()
    this.list.fetchData().then(() => {
      this.$nextTick(() => {
        if (this.$route.query.id && this.list.data[this.$route.query.id]) {
          this.handleOpenSidepage(this.list.data[this.$route.query.id].data)
        }
      })
    })
  },
  methods: {
    getParam () {
      const fromProp = R.is(Function, this.getParams) ? (this.getParams() || {}) : (this.getParams || {})
      const fromParent = this.sidePageDeviceParams()
      const showBaremetal = this.showBaremetalIsolatedDevices || fromProp.show_baremetal_isolated_devices || fromParent.show_baremetal_isolated_devices
      const ret = {
        ...fromParent,
        ...fromProp,
        with_meta: true,
        details: true,
        show_baremetal_isolated_devices: !!showBaremetal,
      }
      if (this.gpuResource === 'guestisolateddevices' && !ret.guest_id) {
        const guestId = this.resId || this.sidePageResourceId()
        if (guestId) ret.guest_id = guestId
      }
      const scope = this.resolveDeviceScope()
      if (scope !== 'gpu' && scope !== 'passthrough') return ret
      const expr = acceleratorDevTypeFilter(scope === 'gpu')
      // guestisolateddevices has no dev_type column; push the condition onto isolated_devices.
      if (this.gpuResource === 'guestisolateddevices') {
        this.appendJointFilter(ret, `isolated_devices.id(isolated_device_id).${expr}`)
        return ret
      }
      if (!ret.filter) {
        ret.filter = expr
      } else if (ret.filter !== expr && !(Array.isArray(ret.filter) && ret.filter.includes(expr))) {
        ret.filter = [ret.filter, expr]
      }
      return ret
    },
    appendJointFilter (params, expr) {
      const existing = params.joint_filter
      const jointFilters = existing ? (Array.isArray(existing) ? existing.slice() : [existing]) : []
      if (!jointFilters.includes(expr)) {
        jointFilters.push(expr)
      }
      params.joint_filter = jointFilters
      return params
    },
    resolveDeviceScope () {
      if (this.deviceScope === 'gpu' || this.deviceScope === 'passthrough') return this.deviceScope
      const tag = this.$vnode && this.$vnode.componentOptions && this.$vnode.componentOptions.tag
      const key = this.$vnode && this.$vnode.key
      const tokens = [tag, key, this.sidePageCurrentTab()]
      for (let i = 0; i < tokens.length; i++) {
        if (tokens[i] === 'gpu' || tokens[i] === 'gpu-device-list') return 'gpu'
        if (tokens[i] === 'passthrough' || tokens[i] === 'passthrough-device-list') return 'passthrough'
      }
      return ''
    },
    sidePageCurrentTab () {
      const parent = this.$parent
      const windowData = parent && parent.params && parent.params.windowData
      return windowData && windowData.currentTab
    },
    sidePageDeviceParams () {
      const tab = this.sidePageCurrentTab()
      if (tab !== 'gpu-device-list' && tab !== 'passthrough-device-list') return {}
      const parent = this.$parent
      const raw = parent && (parent.componentParams || parent.getParams)
      if (!raw || typeof raw !== 'object') return {}
      return { ...raw }
    },
    sidePageResourceId () {
      const parent = this.$parent
      if (!parent) return ''
      return parent.id || (parent.detailData && parent.detailData.id) || ''
    },
    genBaremetalParams (params) {
      if (!this.showBaremetalIsolatedDevices && !params.show_baremetal_isolated_devices) return params
      // guestisolateddevices has no host_id; baremetal scope is show_baremetal_isolated_devices.
      if (this.gpuResource === 'guestisolateddevices') return params
      return this.appendJointFilter({ ...params }, 'hosts.id(host_id).host_type.equals("baremetal")')
    },
    getSidePageDetailParams () {
      return {
        details: true,
        with_meta: true,
        show_baremetal_isolated_devices: !!this.showBaremetalIsolatedDevices,
      }
    },
    handleOpenSidepage (row, tab) {
      this.initSidePageTab(tab)
      this.sidePageTriggerHandle(this, 'GpuSidePage', {
        id: row.id,
        resource: 'isolated_devices',
        getParams: this.getSidePageDetailParams,
        showMonitor: this.resolveDeviceScope() !== 'passthrough',
        currentTab: 'servers-list',
        hideActions: this.showBaremetalIsolatedDevices,
      }, {
        list: this.list,
      })
    },
    async init () {
      this.list.fetchData()
    },
    async updateHostProbeIsolatedDevices () {
      const loading = this.$message.loading(this.$t('compute.host_probe_isolated_devices'), 0)
      try {
        new this.$Manager('hosts', 'v1').performAction({
          id: this.resId,
          action: 'probe-isolated-devices',
        }).then(res => {
          this.list.refresh()
          loading()
        })
      } catch (err) {
        loading()
        throw err
      }
    },
    filterPassthroughListActions (actions) {
      let ret = actions
      if (!this.guestVmPassthroughListActions) {
        ret = ret.filter(o => o.key !== 'UpdateDeviceType')
      }
      if (this.hiddenActionKeys?.length > 0) {
        ret = ret.filter(o => !this.hiddenActionKeys.includes(o.key))
      }
      return ret
    },
    getFinalGroupActions () {
      if (this.isProjectMode || this.showBaremetalIsolatedDevices) return []
      return this.filterPassthroughListActions(this.groupActions)
    },
    getFinalSingleActions () {
      if (this.isProjectMode || this.showBaremetalIsolatedDevices) return []
      return this.filterPassthroughListActions(this.singleActions)
    },
  },
}
</script>
