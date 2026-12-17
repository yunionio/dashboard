<template>
  <div>
    <a-tabs
      v-if="tabs.length > 1"
      :defaultActiveKey="currentComponent"
      :animated="false"
      @change="callback">
      <template v-for="obj of tabs">
        <a-tab-pane :tab="obj.label" :key="obj.key" />
      </template>
    </a-tabs>
    <div
      v-if="networkTags.length && currentComponent === 'VmSecgroupList'"
      class="secgroup-network-tags"
      :class="{ 'mt-2': tabs.length > 1 }">
      <span class="secgroup-network-tags__label">{{ $t('compute.network_tag') }}：</span>
      <template v-for="tag in networkTags">
        <a-tooltip
          v-if="isUnmatchedTag(tag)"
          :key="`unmatched-${tag}`"
          :title="$t('compute.network_tag_unmatched_tip')">
          <a-tag color="orange" class="secgroup-network-tags__item">{{ tag }}</a-tag>
        </a-tooltip>
        <a-tag
          v-else
          :key="tag"
          color="blue"
          class="secgroup-network-tags__item">
          {{ tag }}
        </a-tag>
      </template>
    </div>
    <div :class="{ 'mt-2': tabs.length > 1 || !networkTags.length }">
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
import { getNetworkTags, getUnmatchedNetworkTags } from '@Compute/utils/secgroupDisplay'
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
    unmatchedTagSet () {
      return new Set(getUnmatchedNetworkTags(this.data))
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
    isUnmatchedTag (tag) {
      return this.unmatchedTagSet.has(tag)
    },
  },
}
</script>

<style scoped>
.secgroup-network-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  margin-bottom: 12px;
  line-height: 22px;
}
.secgroup-network-tags__label {
  color: rgba(0, 0, 0, 0.45);
  margin-right: 4px;
  white-space: nowrap;
}
.secgroup-network-tags__item {
  margin: 0 8px 0 0;
}
</style>
