<template>
  <div>
    <dashboard-cards
      v-if="cacheServiceId"
      ref="cacheCards"
      useLocalPanels
      :localPanels="cachePanels" />
    <a-empty v-else :description="$t('aice.llm_cache_service.monitor_empty')" />

    <template v-if="cacheServiceId">
      <a-divider>{{ $t('aice.llm.monitor.attached_external_cache') }}</a-divider>
      <dashboard-cards
        ref="attachedCards"
        useLocalPanels
        :localPanels="attachedPanels" />
    </template>
  </div>
</template>

<script>
import DashboardCards from '@Monitor/components/MonitorCard/DashboardCards'
import { buildPanelName } from '@Monitor/utils'
import WindowsMixin from '@/mixins/windows'
import { LLM_CACHE_SERVICE_MONITOR, LLM_CACHE_SERVICE_ATTACHED_MONITOR } from '@Ai/views/llm/constants'

export default {
  name: 'LlmCacheServiceMonitor',
  components: {
    DashboardCards,
  },
  mixins: [WindowsMixin],
  props: {
    data: {
      type: Object,
      required: false,
    },
    resId: {
      type: String,
      required: false,
    },
  },
  computed: {
    cacheServiceId () {
      return this.resId || this.data?.id || ''
    },
    cachePanels () {
      return this.buildPanels(LLM_CACHE_SERVICE_MONITOR)
    },
    attachedPanels () {
      return this.buildPanels(LLM_CACHE_SERVICE_ATTACHED_MONITOR)
    },
  },
  methods: {
    buildPanels (defs) {
      if (!this.cacheServiceId) return []
      return defs.map(item => ({
        panel_name: buildPanelName(item.label, item.metric, item.fromItem, item.seleteItem),
        constants: item,
        queryData: this.genQueryData(item),
      }))
    },
    genQueryData (val) {
      const opt = val
      if (!val.extraTags) {
        val.extraTags = []
      }
      const select = val.seleteItem.split(',').map((field) => ([
        { type: 'field', params: [field] },
        { type: opt.groupFunc || opt.selectFunction || 'mean', params: [] },
        { type: 'alias', params: [field] },
      ]))
      const model = {
        measurement: val.fromItem,
        select,
        group_by: [],
        tags: [
          {
            key: 'llm_cache_service_id',
            value: this.cacheServiceId,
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
