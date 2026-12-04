<template>
  <div>
    <div v-if="networkTags.length" class="mb-2">
      <span>{{ $t('compute.network_tag') }}：</span>
      <a-tag v-for="tag in networkTags" :key="tag" class="mb-2 mr-1">{{ tag }}</a-tag>
    </div>
    <a-tabs :defaultActiveKey="currentComponent" @change="callback" :animated="false">
      <template v-for="obj of tabs">
        <a-tab-pane :tab="obj.label" :key="obj.key" />
      </template>
    </a-tabs>
    <div class="mt-2">
      <keep-alive>
        <component
          :is="currentComponent"
          :getParams="params"
          :id="id"
          :resId="resId"
          :serverColumns="serverColumns"
          :data="data" />
      </keep-alive>
    </div>
  </div>
</template>

<script>
import { HYPERVISORS_MAP } from '@/constants'
import { getNetworkTags } from '@Compute/utils/secgroupDisplay'
import VmSecgroupList from './VmSecgroup'
import NetworkSecgroupList from './NetSecgroup'

export default {
  name: 'SecgroupIndex',
  components: {
    VmSecgroupList,
    NetworkSecgroupList,
  },
  props: {
    resId: String,
    getParams: {
      type: [Function, Object],
    },
    data: {
      type: Object,
      required: true,
    },
    serverColumns: {
      type: Array,
      default: () => ([]),
    },
  },
  data () {
    return {
      currentComponent: 'VmSecgroupList',
    }
  },
  computed: {
    networkTags () {
      return getNetworkTags(this.data)
    },
    isKvm () {
      return this.data.hypervisor === HYPERVISORS_MAP.kvm.key
    },
    tabs () {
      const ret = [
        {
          key: 'VmSecgroupList',
          label: this.$t('dictionary.server'),
        },
      ]
      if (this.isKvm) {
        ret.push({
          key: 'NetworkSecgroupList',
          label: this.$t('compute.nic'),
        })
      }
      return ret
    },
    id () {
      switch (this.currentComponent) {
        case 'VmSecgroupList':
          return 'VmSecgroupListForVminstanceSidepage'
        default:
          return 'NetworkSecgroupListForVminstanceSidepage'
      }
    },
    params () {
      const params = {
        ...this.getParams,
      }
      return params
    },
  },
  methods: {
    callback (key) {
      this.currentComponent = key
    },
  },
}
</script>
