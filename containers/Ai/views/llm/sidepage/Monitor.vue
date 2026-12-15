<template>
  <div>
    <monitor-signal-cards
      v-if="llmId"
      :llm-id="llmId"
      :is-lmcache="isLmcache"
      :scrape-capable="scrapeCapable" />
    <a-tabs :activeKey="activeTab" @change="handleTabChange">
      <a-tab-pane key="engine" :tab="isLmcache ? $t('aice.llm.monitor.tab.cache') : $t('aice.llm.monitor.tab.engine')">
        <dashboard-cards
          v-if="llmId"
          ref="engineCards"
          useLocalPanels
          :localPanels="enginePanels" />
        <a-empty v-else :description="$t('aice.llm.monitor.no_llm')" />
      </a-tab-pane>
      <a-tab-pane key="container" :tab="$t('aice.llm.monitor.tab.container')">
        <dashboard-cards
          v-if="monitorResId"
          ref="containerCards"
          useLocalPanels
          :localPanels="containerPanels" />
        <a-empty v-else :description="$t('aice.llm.monitor.no_container')" />
      </a-tab-pane>
    </a-tabs>
  </div>
</template>

<script>
import DashboardCards from '@Monitor/components/MonitorCard/DashboardCards'
import { buildPanelName } from '@Monitor/utils'
import WindowsMixin from '@/mixins/windows'
import MonitorSignalCards from '../components/MonitorSignalCards'
import { LLM_CACHE_MONITOR, LLM_ENGINE_MONITOR, POD_MONITOR } from '../constants'

export default {
  name: 'LlmMonitorSidepage',
  components: {
    DashboardCards,
    MonitorSignalCards,
  },
  mixins: [WindowsMixin],
  props: {
    data: {
      type: Object,
      required: false,
    },
    // LLM instance id (SLLM).
    resId: {
      type: String,
      required: false,
    },
    // Underlying container/VM id (cmp_id) for pod_* charts.
    monitorResId: {
      type: String,
      required: false,
    },
  },
  data () {
    return {
      activeTab: 'engine',
    }
  },
  computed: {
    llmId () {
      return this.resId || this.data?.id || ''
    },
    backend () {
      return (this.data?.llm_type || this.data?.backend || '').toLowerCase()
    },
    isLmcache () {
      return this.backend === 'lmcache' || this.data?.owner_kind === 'llm_cache_service'
    },
    lmcacheRole () {
      return (this.data?.lmcache_role || this.data?.llm_spec?.lmcache?.role || '').toLowerCase()
    },
    scrapeCapable () {
      if (this.isLmcache) {
        // Coordinator pods have no Prometheus metrics endpoint.
        return this.lmcacheRole !== 'coordinator'
      }
      const backend = (this.data?.llm_type || this.data?.backend || '').toLowerCase()
      if (backend === 'ollama') return false
      if (this.data?.dist_role === 'follower') return false
      return true
    },
    enginePanels () {
      const panels = this.isLmcache ? LLM_CACHE_MONITOR : LLM_ENGINE_MONITOR
      return panels.map(item => ({
        panel_name: buildPanelName(item.label, item.metric, item.fromItem, item.seleteItem),
        constants: item,
        queryData: this.genQueryData(item, 'llm_id', this.llmId),
      }))
    },
    containerPanels () {
      if (!this.monitorResId) return []
      return POD_MONITOR.map(item => ({
        panel_name: buildPanelName(item.label, item.metric, item.fromItem, item.seleteItem),
        constants: item,
        queryData: this.genQueryData(item, 'vm_id', this.monitorResId),
      }))
    },
  },
  methods: {
    handleTabChange (key) {
      this.activeTab = key
      this.$nextTick(() => {
        const ref = key === 'engine' ? this.$refs.engineCards : this.$refs.containerCards
        if (ref && typeof ref.initMonitorConfig === 'function') {
          ref.initMonitorConfig()
        }
      })
    },
    genQueryData (val, idKey, idValue) {
      const opt = val
      if (!val.extraTags) {
        val.extraTags = []
      }
      let select = []
      if (val.as) {
        const asItems = val.as.split(',')
        select = val.seleteItem.split(',').map((field, i) => ([
          { type: 'field', params: [field] },
          { type: opt.groupFunc || opt.selectFunction || 'mean', params: [] },
          { type: 'alias', params: [asItems[i]] },
        ]))
      } else {
        select = val.seleteItem.split(',').map((field) => ([
          { type: 'field', params: [field] },
          { type: opt.groupFunc || opt.selectFunction || 'mean', params: [] },
          { type: 'alias', params: [field] },
        ]))
      }
      const model = {
        measurement: val.fromItem,
        select,
        group_by: [],
        tags: [
          {
            key: idKey,
            value: idValue,
            operator: '=',
          },
          ...val.extraTags,
        ],
      }
      if (val.groupBy && val.groupBy.length > 0) {
        val.groupBy.forEach(group => {
          model.group_by.push({
            type: 'tag',
            params: [group],
          })
        })
      }
      return {
        metric_query: [{ model }],
        scope: this.$store.getters.scope,
        unit: true,
        skip_check_series: true,
      }
    },
  },
}
</script>
