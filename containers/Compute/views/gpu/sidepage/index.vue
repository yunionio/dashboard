<template>
  <base-side-page
    ref="sidePage"
    @cancel="cancelSidePage"
    :title="pageTitle"
    :icon="pageIcon"
    :res-name="detailData.name"
    :actions="params.actions"
    :current-tab="params.windowData.currentTab"
    :tabs="detailTabs"
    :loaded="loaded"
    @tab-change="handleTabChange">
    <template v-slot:actions v-if="showSidePageActions">
      <actions :options="singleActions" :row="detailData" button-type="link" button-size="small" />
    </template>
    <component
      :is="params.windowData.currentTab"
      :res-id="detailData.id"
      :id="listId"
      :data="detailData"
      :on-manager="onManager"
      :gpu-columns="columns"
      :getParams="getParams"
      v-bind="tabExtraProps" />
  </base-side-page>
</template>

<script>
import { mapGetters } from 'vuex'
import SidePageMixin from '@/mixins/sidePage'
import WindowsMixin from '@/mixins/windows'
import { isAcceleratorDevType } from '@Compute/constants'
import Actions from '@/components/PageList/Actions'
import AssociatedInstances from './AssociatedInstances'
import GpuDetail from './Detail'
import Monitor from './Monitor'
import SingleActionsMixin from '../mixins/singleActions'
import ColumnsMixin from '../mixins/columns'
export default {
  name: 'GpuSidePage',
  components: {
    GpuDetail,
    Actions,
    AssociatedInstances,
    GpuMonitor: Monitor,
  },
  mixins: [SidePageMixin, WindowsMixin, ColumnsMixin, SingleActionsMixin],
  data () {
    return {
      columns: [],
    }
  },
  computed: {
    ...mapGetters(['isProjectMode']),
    showMonitor () {
      const options = this.params && this.params.options
      if (options && options.showMonitor !== undefined) return !!options.showMonitor
      const matched = (this.$route && this.$route.matched) || []
      for (let i = matched.length - 1; i >= 0; i--) {
        const scope = matched[i].meta && matched[i].meta.deviceScope
        if (scope) return scope === 'gpu'
      }
      return false
    },
    isKvmHost () {
      const hostType = String(this.deviceHostType || '').toLowerCase()
      return hostType === 'kvm' || hostType === 'hypervisor'
    },
    showGpuMonitor () {
      return this.showMonitor && !this.isKvmHost
    },
    pageTitle () {
      return this.showMonitor ? 'GPU' : this.$t('compute.text_113')
    },
    pageIcon () {
      return this.showMonitor ? 'gpu' : 'passthrough'
    },
    detailTabs () {
      const tabs = [
        { label: this.$t('compute.text_238'), key: 'gpu-detail' },
        { label: this.$t('compute.associated_instances'), key: 'associated-instances' },
      ]
      if (this.showGpuMonitor && isAcceleratorDevType(this.detailData.dev_type)) {
        tabs.push({ label: this.$t('compute.monitor.gpu'), key: 'gpu-monitor' })
      }
      tabs.push({ label: this.$t('compute.text_240'), key: 'event-drawer' })
      return tabs
    },
    showSidePageActions () {
      return !this.isProjectMode && !this.params.options?.hideActions
    },
    deviceHostType () {
      return this.detailData.host_type || this.listRowData.host_type || ''
    },
    tabExtraProps () {
      const props = { showMonitor: this.showMonitor }
      if (this.params.windowData.currentTab === 'associated-instances') {
        props.hostType = this.deviceHostType
      }
      return props
    },
    getParams () {
      if (this.params.windowData.currentTab === 'servers-list') {
        return {
          filter: `id.equals(${this.detailData.guest_id})`,
        }
      }
      return null
    },
    listId () {
      switch (this.params.windowData.currentTab) {
        case 'event-drawer':
          return 'EventListForGpuSidePage'
        case 'associated-instances':
          return 'AssociatedGpusForGpuSidePage'
        default:
          return ''
      }
    },
  },
  created () {
    if (this.params.tab) this.handleTabChange(this.params.tab)
    this.$bus.$on('gpu-sidepage-refresh', () => {
      this.fetchData()
    })
  },
}
</script>
