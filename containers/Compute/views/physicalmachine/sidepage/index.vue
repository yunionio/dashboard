<template>
  <base-side-page
    @cancel="cancelSidePage"
    :title="$t('compute.text_112')"
    icon="res-physicalmachine"
    :res-name="detailData.name"
    :current-tab="params.windowData.currentTab"
    :tabs="detailTabs"
    :loaded="loaded"
    @tab-change="handleTabChange">
    <template v-slot:actions>
      <actions :options="singleActions" :row="detailData" button-type="link" button-size="small" />
    </template>
    <component
      source="physicalmachine"
      :is="params.windowData.currentTab"
      :key="params.windowData.currentTab"
      :id="listId"
      :res-id="data.id"
      :data="detailData"
      :hostInfo="detailData"
      :on-manager="onManager"
      :getParams="getParams"
      :columns="columns"
      :force-kvm="true"
      :guest_id="detailData.server_id || ''"
      :device-scope="deviceScopeForTab"
      :show-baremetal-isolated-devices="isDeviceTab"
      cloud-env="baremetal"
      taskResource="compute-tasks"
      @tab-change="handleTabChange" />
  </base-side-page>
</template>

<script>
import * as R from 'ramda'
import GpuList from '@Compute/views/gpu/components/List'
import SidePageMixin from '@/mixins/sidePage'
import WindowsMixin from '@/mixins/windows'
import Actions from '@/components/PageList/Actions'
import { hasPermission } from '@/utils/auth'
import BaremetalList from './Baremetal'
import PhysicalmachineDetail from './Detail'
import NetworkList from './Network'
import BmcLog from './BMCLog'
import StorageList from '../../host/sidepage/Storage'
import Monitor from '../../baremetal/sidepage/Monitor'
import SingleActionsMixin from '../mixins/singleActions'
import ColumnsMixin from '../mixins/columns'
export default {
  name: 'PhysicalmachineSidePage',
  components: {
    PhysicalmachineDetail,
    BaremetalList,
    NetworkList,
    StorageList,
    'gpu-device-list': GpuList,
    'passthrough-device-list': GpuList,
    BmcLog,
    Monitor,
    Actions,
  },
  mixins: [SidePageMixin, WindowsMixin, ColumnsMixin, SingleActionsMixin],
  computed: {
    detailTabs () {
      let tabs = [
        { label: this.$t('compute.text_238'), key: 'physicalmachine-detail' },
        { label: this.$t('compute.text_864'), key: 'baremetal-list' },
        { label: this.$t('compute.text_104'), key: 'network-list' },
        { label: this.$t('compute.text_99'), key: 'storage-list' },
        { label: this.$t('compute.host.gpu_models.title'), key: 'gpu-device-list' },
        { label: this.$t('compute.text_113'), key: 'passthrough-device-list' },
        { label: this.$t('compute.text_608'), key: 'monitor' },
        { label: this.$t('compute.text_865'), key: 'bmc-log' },
        { label: this.$t('table.title.task'), key: 'task-drawer' },
        { label: this.$t('compute.text_240'), key: 'event-drawer' },
      ]
      if (!hasPermission({ key: 'baremetalevents_list' })) {
        tabs = R.reject(R.propEq('key', 'bmc-log'), tabs)
      }
      return tabs
    },
    getParams () {
      if (this.params.windowData.currentTab === 'baremetal-list') {
        return {
          host: this.data.id,
        }
      } else if (this.params.windowData.currentTab === 'storage-list') {
        return {
          details: true,
          with_meta: true,
          limit: 20,
          host_id: this.data.id,
        }
      } else if (this.isDeviceTab) {
        return {
          host_id: this.id || this.detailData.id,
          show_baremetal_isolated_devices: true,
        }
      } else if (this.params.windowData.currentTab === 'bmc-log') {
        return {
          host_id: this.data.id,
        }
      }
      return null
    },
    isDeviceTab () {
      const tab = this.params.windowData.currentTab
      return tab === 'gpu-device-list' || tab === 'passthrough-device-list'
    },
    deviceScopeForTab () {
      const tab = this.params.windowData.currentTab
      if (tab === 'gpu-device-list') return 'gpu'
      if (tab === 'passthrough-device-list') return 'passthrough'
      return undefined
    },
    listId () {
      switch (this.params.windowData.currentTab) {
        case 'event-drawer':
          return 'EventListForPhysicalmachineSidePage'
        case 'baremetal-list':
          return 'BaremetalListForPhysicalmachineSidePage'
        case 'network-list':
          return 'NetworkListForPhysicalmachineSidePage'
        case 'storage-list':
          return 'StorageListForPhysicalmachineSidePage'
        case 'gpu-device-list':
          return 'GpuDeviceListForPhysicalmachineSidePage'
        case 'passthrough-device-list':
          return 'PassthroughDeviceListForPhysicalmachineSidePage'
        default:
          return ''
      }
    },
  },
}
</script>
