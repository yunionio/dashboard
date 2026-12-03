<template>
  <div>
    <dashboard-cards
      v-if="deploymentId"
      ref="deployCards"
      useLocalPanels
      :localPanels="deployPanels" />
    <a-empty v-else :description="$t('aice.llm.monitor.no_llm')" />

    <a-divider>{{ $t('aice.llm.monitor.replicas') }}</a-divider>
    <a-table
      size="small"
      row-key="id"
      :loading="replicaLoading"
      :columns="replicaColumns"
      :data-source="replicaRows"
      :pagination="false" />
  </div>
</template>

<script>
import DashboardCards from '@Monitor/components/MonitorCard/DashboardCards'
import { buildPanelName } from '@Monitor/utils'
import WindowsMixin from '@/mixins/windows'
import { LLM_DEPLOYMENT_MONITOR } from '@Ai/views/llm/constants'

export default {
  name: 'LlmDeploymentMonitorSidepage',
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
  data () {
    return {
      replicaLoading: false,
      replicas: [],
      replicaMetrics: {},
      timer: null,
    }
  },
  computed: {
    deploymentId () {
      return this.resId || this.data?.id || ''
    },
    deployPanels () {
      if (!this.deploymentId) return []
      return LLM_DEPLOYMENT_MONITOR.map(item => ({
        panel_name: buildPanelName(item.label, item.metric, item.fromItem, item.seleteItem),
        constants: item,
        queryData: this.genQueryData(item),
      }))
    },
    replicaColumns () {
      const fmt = (val, digits = 2, unit = '') => {
        if (val == null || Number.isNaN(Number(val))) {
          return this.$t('aice.llm.monitor.signal.not_collected')
        }
        const n = Number(val).toFixed(digits)
        return unit ? `${n} ${unit}` : n
      }
      return [
        {
          title: this.$t('aice.llm.monitor.replica_name'),
          dataIndex: 'name',
          key: 'name',
        },
        {
          title: this.$t('aice.llm.monitor.replica_role'),
          dataIndex: 'dist_role',
          key: 'dist_role',
          customRender: (text, row) => {
            if (!text) return this.$t('aice.llm_deployment.dist_role.single')
            if (text === 'leader') {
              return this.$t('aice.llm_deployment.dist_role.leader', [row.dist_rank ?? 0, row.dist_nnodes || 1])
            }
            if (text === 'follower') {
              return this.$t('aice.llm_deployment.dist_role.follower', [row.dist_rank ?? 0, row.dist_nnodes || 1])
            }
            return text
          },
        },
        {
          title: this.$t('aice.llm.monitor.requests_running'),
          key: 'requests_running',
          customRender: (_, row) => fmt(this.metricOf(row.id, 'requests_running'), 0),
        },
        {
          title: this.$t('aice.llm.monitor.requests_waiting'),
          key: 'requests_waiting',
          customRender: (_, row) => fmt(this.metricOf(row.id, 'requests_waiting'), 0),
        },
        {
          title: this.$t('aice.llm.monitor.kv_cache_usage'),
          key: 'kv_cache_usage',
          customRender: (_, row) => fmt(this.metricOf(row.id, 'kv_cache_usage'), 3),
        },
        {
          title: this.$t('aice.llm.monitor.generation_tokens_per_second'),
          key: 'generation_tokens_per_second',
          customRender: (_, row) => fmt(this.metricOf(row.id, 'generation_tokens_per_second'), 1),
        },
        {
          title: this.$t('aice.llm.monitor.ttft_seconds_p95'),
          key: 'ttft_seconds_p95',
          customRender: (_, row) => fmt(this.metricOf(row.id, 'ttft_seconds_p95'), 3, 's'),
        },
        {
          title: this.$t('aice.llm.monitor.gpu_util'),
          key: 'gpu_util',
          customRender: (_, row) => fmt(this.metricOf(row.id, 'gpu_util'), 1, '%'),
        },
        {
          title: this.$t('aice.llm.monitor.scrape_status'),
          key: 'scrape_status',
          customRender: (_, row) => {
            const status = this.metricOf(row.id, 'scrape_status')
            if (status == null) return this.$t('aice.llm.monitor.signal.not_collected')
            return Number(status) >= 1
              ? this.$t('aice.llm.monitor.signal.scrape_ok')
              : this.$t('aice.llm.monitor.signal.scrape_failed')
          },
        },
      ]
    },
    replicaRows () {
      return this.replicas || []
    },
  },
  watch: {
    deploymentId: {
      immediate: true,
      handler (id) {
        this.clearTimer()
        if (id) {
          this.refreshReplicas()
          this.timer = setInterval(this.refreshReplicas, 30000)
        } else {
          this.replicas = []
          this.replicaMetrics = {}
        }
      },
    },
  },
  beforeDestroy () {
    this.clearTimer()
  },
  methods: {
    clearTimer () {
      if (this.timer) {
        clearInterval(this.timer)
        this.timer = null
      }
    },
    metricOf (id, key) {
      return this.replicaMetrics?.[id]?.[key]
    },
    async refreshReplicas () {
      if (!this.deploymentId || this.replicaLoading) return
      this.replicaLoading = true
      try {
        const { data } = await new this.$Manager('llms', 'v2').list({
          params: {
            llm_deployment: this.deploymentId,
            scope: this.$store.getters.scope,
            limit: 200,
          },
        })
        const rows = data?.data || []
        this.replicas = rows
        const ids = rows.map(r => r.id).filter(Boolean)
        if (!ids.length) {
          this.replicaMetrics = {}
          return
        }
        const monitorRes = await new this.$Manager('unifiedmonitors', 'v1').get({
          id: 'resource-metrics',
          params: {
            res_ids: ids,
            res_type: 'llm',
          },
        })
        this.replicaMetrics = monitorRes.data?.resource_metrics || {}
      } catch (e) {
        // Keep previous rows on transient failures.
      } finally {
        this.replicaLoading = false
      }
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
            key: 'llm_deployment_id',
            value: this.deploymentId,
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
