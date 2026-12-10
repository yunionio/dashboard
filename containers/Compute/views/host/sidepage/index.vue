<template>
  <base-side-page
    @cancel="cancelSidePage"
    :title="$t('compute.text_111')"
    icon="res-host"
    :res-name="detailData.name"
    :current-tab="params.windowData.currentTab"
    :tabs="detailTabs"
    :loaded="loaded"
    @tab-change="handleTabChange">
    <template v-slot:actions>
      <actions :options="singleActions" :row="detailData" button-type="link" button-size="small" />
    </template>
    <component
      :is="params.windowData.currentTab"
      :key="params.windowData.currentTab"
      :res-id="data.id"
      :id="listId"
      :data="detailData"
      :hostInfo="detailData"
      :columns="columns"
      :on-manager="onManager"
      :refresh="refresh"
      :getParams="getParams"
      :device-scope="deviceScopeForTab"
      :probeHostDevices="probeHostDevices"
      taskResource="compute-tasks"
      @tab-change="handleTabChange" />
  </base-side-page>
</template>

<script>
import * as R from 'ramda'
import NetworkList from '@Compute/views/physicalmachine/sidepage/Network'
import ServerRecovery from '@Compute/views/server-recovery/components/List'
import GpuList from '@Compute/views/gpu/components/List'
import BmcLog from '@Compute/views/physicalmachine/sidepage/BMCLog'
import { hasPermission } from '@/utils/auth'
import SidePageMixin from '@/mixins/sidePage'
import WindowsMixin from '@/mixins/windows'
import Actions from '@/components/PageList/Actions'
import HostDetail from './Detail'
import Dashboard from './Dashboard'
import StorageList from './Storage'
import Monitor from './Monitor'
import VminstanceList from './VminstanceList'
import Dmesg from './Dmesg'
import HostAlertHistory from './AlertList'
import SingleActionsMixin from '../mixins/singleActions'
import ColumnsMixin from '../mixins/columns'
export default {
  name: 'HostSidePage',
  components: {
    HostDetail,
    Dashboard,
    VminstanceList,
    NetworkList,
    StorageList,
    'gpu-device-list': GpuList,
    'passthrough-device-list': GpuList,
    ServerRecovery,
    Actions,
    Monitor,
    BmcLog,
    Dmesg,
    HostAlertHistory,
    'host-alert-history': HostAlertHistory,
  },
  mixins: [SidePageMixin, WindowsMixin, ColumnsMixin, SingleActionsMixin],
  computed: {
    detailTabs () {
      let vmListText = this.$t('compute.text_91')
      if (this.data && this.data.data && this.data.data.host_type === 'container') {
        vmListText = this.$t('compute.host.host_type.container.title')
      }
      let tabs = [
        { label: this.$t('compute.text_238'), key: 'host-detail' },
        { label: this.$t('compute.text_606'), key: 'dashboard' },
        { label: vmListText, key: 'vminstance-list' },
        { label: this.$t('compute.text_104'), key: 'network-list' },
        { label: this.$t('compute.text_99'), key: 'storage-list' },
        { label: this.$t('compute.host.gpu_models.title'), key: 'gpu-device-list' },
        { label: this.$t('compute.text_113'), key: 'passthrough-device-list' },
        { label: this.$t('compute.text_114'), key: 'server-recovery' },
        { label: this.$t('compute.text_608'), key: 'monitor' },
        { label: this.$t('dictionary.alertrecord'), key: 'host-alert-history' },
        { label: this.$t('table.title.task'), key: 'task-drawer' },
        { label: this.$t('compute.text_240'), key: 'event-drawer' },
        { label: this.$t('compute.dmesg_log'), key: 'dmesg' },
      ]
      if (!hasPermission({ key: 'baremetalnetworks_list' })) {
        tabs = R.remove(R.findIndex(R.propEq('key', 'network-list'))(tabs), 1, tabs)
      }
      if (!hasPermission({ key: 'hoststorages_list' })) {
        tabs = R.remove(R.findIndex(R.propEq('key', 'storage-list'))(tabs), 1, tabs)
      }
      if (
        this.data && this.data.data && this.data.data.is_baremetal &&
        hasPermission({ key: 'baremetalevents_list' })
      ) {
        tabs = R.insert(tabs.length - 1, { label: this.$t('compute.text_865'), key: 'bmc-log' }, tabs)
      }
      return tabs
    },
    probeHostDevices () {
      return this.data && this.data.data && (this.data.data.host_type === 'hypervisor' || this.data.data.host_type === 'container')
    },
    deviceScopeForTab () {
      const tab = this.params.windowData.currentTab
      if (tab === 'gpu-device-list') return 'gpu'
      if (tab === 'passthrough-device-list') return 'passthrough'
      return undefined
    },
    getParams () {
      if (this.params.windowData.currentTab === 'vminstance-list') {
        return {
          host: this.data.id,
        }
      } else if (this.params.windowData.currentTab === 'storage-list') {
        return {
          host_id: this.data.id,
          details: true,
          with_meta: true,
          limit: 20,
        }
      } else if (this.params.windowData.currentTab === 'server-recovery') {
        return {
          host: this.data.id,
        }
      } else if (
        this.params.windowData.currentTab === 'gpu-device-list' ||
        this.params.windowData.currentTab === 'passthrough-device-list'
      ) {
        return {
          host: this.id || this.detailData.id,
        }
      } else if (this.params.windowData.currentTab === 'bmc-log') {
        return {
          host_id: this.data.id,
        }
      }
      return null
    },
    listId () {
      switch (this.params.windowData.currentTab) {
        case 'event-drawer':
          return 'EventListForHostSidePage'
        case 'host-alert-history':
          return 'AlertResourceListForHostSidePage'
        case 'vminstance-list':
          return 'VminstanceListForHostSidePage'
        case 'storage-list':
          return 'StorageListForHostSidePage'
        case 'gpu-device-list':
          return 'GpuDeviceListForHostSidePage'
        case 'passthrough-device-list':
          return 'PassthroughDeviceListForHostSidePage'
        case 'server-recovery':
          return 'ServerRecoveryListForHostSidePage'
        default:
          return ''
      }
    },
  },
}
</script>
