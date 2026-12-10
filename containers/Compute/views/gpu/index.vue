<template>
  <div>
    <page-header :title="pageTitle" :tabs="tabOptions" :current-tab.sync="curTab" />
    <page-body>
      <gpu-list
        v-if="curTab !== 'pci-list'"
        :key="listKey"
        :id="listId"
        :device-scope="deviceScope"
        :show-baremetal-isolated-devices="curTab === 'baremetal-gpu-list'" />
      <pci-list v-else :key="listKey" :id="pciListId" :device-scope="deviceScope" />
    </page-body>
  </div>
</template>

<script>
import GpuList from './components/List'
import PciList from '../pci/components/PciList'
export default {
  name: 'GPUIndex',
  components: {
    GpuList,
    PciList,
  },
  data () {
    return {
      curTab: 'gpu-list',
    }
  },
  computed: {
    deviceScope () {
      const matched = this.$route.matched || []
      for (let i = matched.length - 1; i >= 0; i--) {
        const scope = matched[i].meta && matched[i].meta.deviceScope
        if (scope) return scope
      }
      return 'passthrough'
    },
    isGpuMenu () {
      return this.deviceScope === 'gpu'
    },
    pageTitle () {
      return this.isGpuMenu ? 'GPU' : this.$t('compute.text_113')
    },
    listKey () {
      return this.deviceScope + '-' + this.curTab
    },
    listId () {
      const baremetal = this.curTab === 'baremetal-gpu-list'
      if (this.isGpuMenu) {
        return baremetal ? 'BaremetalGpuDeviceList' : 'GpuDeviceList'
      }
      return baremetal ? 'BaremetalGpuList' : 'GpuList'
    },
    pciListId () {
      return this.isGpuMenu ? 'GpuDevicePciList' : 'PciList'
    },
    tabOptions () {
      const typeTab = {
        label: this.isGpuMenu ? this.$t('compute.pci.gpu_device_type') : this.$t('compute.pci.passthrough_device_type'),
        key: 'pci-list',
      }
      if (this.isGpuMenu) {
        return [
          { label: this.$t('compute.text_111') + 'GPU', key: 'gpu-list' },
          { label: this.$t('compute.text_112') + 'GPU', key: 'baremetal-gpu-list' },
          typeTab,
        ]
      }
      return [
        { label: this.$t('compute.text_111') + this.$t('compute.pci.passthrough_device'), key: 'gpu-list' },
        { label: this.$t('compute.text_112') + this.$t('compute.pci.passthrough_device'), key: 'baremetal-gpu-list' },
        typeTab,
      ]
    },
  },
}
</script>
