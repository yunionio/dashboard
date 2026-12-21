<template>
  <div>
    <div v-if="showSummary && rows.length" class="rollup-summary mb-3">
      <div class="rollup-summary-title w-100 text-color-help mb-1">{{ $t('aice.aiproxy.observability.page_summary_hint') }}</div>
      <div v-for="item in summaryItems" :key="item.label" class="summary-item">
        <div class="summary-label">{{ item.label }}</div>
        <div class="summary-value">{{ item.value }}</div>
      </div>
    </div>
    <page-list
      :list="list"
      :columns="columns"
      :show-searchbox="false"
      :show-single-actions="false"
      :group-actions="[]" />
  </div>
</template>

<script>
import ListMixin from '@/mixins/list'
import WindowsMixin from '@/mixins/windows'
import { Manager } from '@/utils/manager'
import { getAiproxyResourceScope } from '@Ai/constants/aiproxyResources'
import { cacheHitRatePercent, formatMicros } from '@Ai/utils/aiproxyFormat'
import { fetchAiRoutingNameMap } from '@Ai/utils/aiRoutingNames'
import { fetchAiModelNameMap } from '@Ai/utils/aiModelNames'
import { fetchAiProviderMetaMap } from '@Ai/utils/aiProviderNames'

export default {
  name: 'AiproxyUsageRollupTable',
  mixins: [WindowsMixin, ListMixin],
  props: {
    id: {
      type: String,
      default: 'AiproxyUsageRollupTable',
    },
    params: {
      type: Object,
      default: () => ({}),
    },
    showSummary: {
      type: Boolean,
      default: true,
    },
  },
  data () {
    return {
      rows: [],
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'ai_usage_rollups',
        getParams: () => ({
          ...(this.params || {}),
          scope: getAiproxyResourceScope('ai_usage_rollups', this),
          limit: 100,
          details: true,
        }),
        fetchDataCb: async response => {
          const body = response && response.data
          if (!body) {
            this.rows = []
            return
          }
          const rows = Array.isArray(body) ? body : (body.data || body.ai_usage_rollups || [])
          this.rows = await this.enrichRows(rows)
        },
      }),
      columns: [
        {
          field: 'hour',
          title: this.$t('aice.aiproxy.observability.hour'),
          minWidth: 150,
          slots: {
            default: ({ row }) => {
              const text = row.hour ? this.$moment(row.hour).format('YYYY-MM-DD HH:00') : '-'
              return [<span>{text}</span>, <copy class="ml-1" message={row.hour || ''} />]
            },
          },
          formatter: ({ row }) => (row.hour ? this.$moment(row.hour).format('YYYY-MM-DD HH:00') : '-'),
        },
        {
          field: 'route_id',
          title: this.$t('aice.aiproxy.routing'),
          minWidth: 150,
          slots: {
            default: ({ row }) => {
              if (!row.route_id) return [<span>-</span>]
              const text = row.route_name || row.route_id
              return [
                <a-tooltip title={row.route_id}>
                  <side-page-trigger permission="ai_routings_get" name="AiRoutingSidePage" id={row.route_id} vm={this}>
                    {text}
                  </side-page-trigger>
                </a-tooltip>,
              ]
            },
          },
          formatter: ({ row }) => row.route_name || row.route_id || '-',
        },
        {
          field: 'api_key_id',
          title: this.$t('aice.aiproxy.virtual_key'),
          minWidth: 150,
          slots: {
            default: ({ row }) => {
              if (!row.api_key_id) return [<span>-</span>]
              const text = row.api_key_name || row.api_key_id
              return [
                <a-tooltip title={row.api_key_id}>
                  <side-page-trigger permission="ai_virtual_keys_get" name="AiVirtualKeySidePage" id={row.api_key_id} vm={this}>
                    {text}
                  </side-page-trigger>
                </a-tooltip>,
              ]
            },
          },
          formatter: ({ row }) => row.api_key_name || row.api_key_id || '-',
        },
        {
          field: 'model_id',
          title: this.$t('aice.aiproxy.model'),
          minWidth: 160,
          slots: {
            default: ({ row }) => {
              if (!row.model_id) return [<span>-</span>]
              const text = row.model_name || row.model_id
              return [<a-tooltip title={row.model_id}><span>{text}</span></a-tooltip>]
            },
          },
          formatter: ({ row }) => row.model_name || row.model_id || '-',
        },
        {
          field: 'provider_id',
          title: this.$t('aice.aiproxy.provider'),
          minWidth: 160,
          slots: {
            default: ({ row }) => {
              if (!row.provider_id) return [<span>-</span>]
              const text = row.provider_name || row.provider_id
              return [<a-tooltip title={row.provider_id}><span>{text}</span></a-tooltip>]
            },
          },
          formatter: ({ row }) => row.provider_name || row.provider_id || '-',
        },
        { field: 'requests', title: this.$t('aice.aiproxy.observability.requests'), width: 90 },
        { field: 'successes', title: this.$t('aice.aiproxy.observability.successes'), width: 90 },
        { field: 'failures', title: this.$t('aice.aiproxy.observability.failures'), width: 90 },
        { field: 'attempts', title: this.$t('aice.aiproxy.observability.attempts_count'), width: 90 },
        { field: 'fallback_count', title: this.$t('aice.aiproxy.observability.fallback_count'), width: 100 },
        { field: 'health_skipped_count', title: this.$t('aice.aiproxy.observability.health_skipped'), width: 120 },
        {
          field: 'decision',
          title: this.$t('aice.aiproxy.observability.decision'),
          width: 120,
          formatter: ({ row }) => `${row.decision_requests || 0}/${row.decision_failures || 0}`,
          slots: {
            default: ({ row }) => {
              const tags = [<span>{row.decision_requests || 0}/{row.decision_failures || 0}</span>]
              if (row.decision_priority_fallbacks || row.decision_timeouts) {
                tags.push(<a-tag color="orange" class="ml-1">{`${row.decision_priority_fallbacks || 0}/${row.decision_timeouts || 0}`}</a-tag>)
              }
              return tags
            },
          },
        },
        {
          field: 'tokens',
          title: this.$t('aice.aiproxy.observability.tokens_detail'),
          minWidth: 190,
          formatter: ({ row }) => `uncached:${row.uncached_input_tokens || 0} cacheR:${row.cached_read_tokens || 0} cacheW:${row.cache_write_tokens || 0} out:${row.output_tokens || 0} reason:${row.reasoning_tokens || 0}`,
        },
        {
          field: 'cache_hit_rate',
          title: this.$t('aice.aiproxy.observability.cache_hit_rate'),
          width: 110,
          formatter: ({ row }) => {
            const rate = cacheHitRatePercent(row)
            return rate == null ? '-' : `${rate}%`
          },
        },
        {
          field: 'cost_micro',
          title: this.$t('aice.aiproxy.observability.cost'),
          minWidth: 130,
          formatter: ({ row }) => formatMicros((row.cost_micro || 0) + (row.decision_cost_micro || 0), row.currency || ''),
        },
        {
          field: 'latency_avg',
          title: this.$t('aice.aiproxy.observability.latency_avg'),
          width: 110,
          formatter: ({ row }) => (row.requests > 0 ? `${Math.round((row.latency_ms_sum || 0) / row.requests)}ms` : '-'),
        },
        {
          field: 'latency_ms_max',
          title: this.$t('aice.aiproxy.observability.latency_max'),
          width: 110,
          formatter: ({ row }) => (row.latency_ms_max != null ? `${row.latency_ms_max}ms` : '-'),
        },
        {
          field: 'ttft_avg',
          title: this.$t('aice.aiproxy.observability.ttft'),
          width: 100,
          formatter: ({ row }) => (row.requests > 0 ? `${Math.round((row.ttft_ms_sum || 0) / row.requests)}ms` : '-'),
        },
        {
          field: 'actions',
          title: this.$t('common.action'),
          width: 120,
          slots: {
            default: ({ row }) => [
              <a-button type="link" size="small" onClick={() => this.$emit('view-requests', row)}>
                {this.$t('aice.aiproxy.observability.view_requests')}
              </a-button>,
            ],
          },
        },
      ],
    }
  },
  computed: {
    totals () {
      const t = {
        requests: 0,
        successes: 0,
        failures: 0,
        attempts: 0,
        fallback_count: 0,
        health_skipped_count: 0,
        decision_requests: 0,
        decision_failures: 0,
        uncached_input_tokens: 0,
        cached_read_tokens: 0,
        cache_write_tokens: 0,
        output_tokens: 0,
        reasoning_tokens: 0,
        cost_micro: 0,
        decision_cost_micro: 0,
        latency_ms_sum: 0,
        ttft_ms_sum: 0,
      }
      const currency = (this.rows[0] && this.rows[0].currency) || ''
      this.rows.forEach(row => {
        Object.keys(t).forEach(key => {
          t[key] += Number(row[key] || 0)
        })
      })
      return { ...t, currency }
    },
    summaryItems () {
      const t = this.totals
      const rate = cacheHitRatePercent(t)
      const avgLatency = t.requests > 0 ? `${Math.round(t.latency_ms_sum / t.requests)}ms` : '-'
      const avgTtft = t.requests > 0 ? `${Math.round(t.ttft_ms_sum / t.requests)}ms` : '-'
      return [
        { label: this.$t('aice.aiproxy.observability.requests'), value: t.requests },
        { label: this.$t('aice.aiproxy.observability.successes'), value: t.successes },
        { label: this.$t('aice.aiproxy.observability.failures'), value: t.failures },
        { label: this.$t('aice.aiproxy.observability.attempts_count'), value: t.attempts },
        { label: this.$t('aice.aiproxy.observability.fallback_count'), value: t.fallback_count },
        { label: this.$t('aice.aiproxy.observability.health_skipped'), value: t.health_skipped_count },
        { label: this.$t('aice.aiproxy.observability.decision'), value: `${t.decision_requests}/${t.decision_failures}` },
        { label: this.$t('aice.aiproxy.observability.tokens'), value: t.uncached_input_tokens + t.cached_read_tokens + t.cache_write_tokens + t.output_tokens },
        { label: this.$t('aice.aiproxy.observability.cache_hit_rate'), value: rate == null ? '-' : `${rate}%` },
        { label: this.$t('aice.aiproxy.observability.cost'), value: formatMicros(t.cost_micro + t.decision_cost_micro, t.currency) },
        { label: this.$t('aice.aiproxy.observability.latency_avg'), value: avgLatency },
        { label: this.$t('aice.aiproxy.observability.ttft'), value: avgTtft },
      ]
    },
  },
  watch: {
    params: {
      deep: true,
      handler () {
        this.refresh()
      },
    },
  },
  created () {
    this.list.fetchData()
  },
  methods: {
    refresh () {
      if (this.list) this.list.refresh()
    },
    async fetchVirtualKeyNameMap (ids) {
      const uniqueIds = [...new Set((ids || []).filter(Boolean))]
      if (!uniqueIds.length) return {}
      try {
        const manager = new Manager('ai_virtual_keys')
        const { data: { data = [] } } = await manager.list({
          params: {
            scope: getAiproxyResourceScope('ai_virtual_keys', this),
            details: true,
            filter: `id.in(${uniqueIds.map(id => `'${id}'`).join(',')})`,
            limit: uniqueIds.length,
          },
        })
        const map = {}
        ;(data || []).forEach(item => {
          if (item?.id) map[item.id] = item.name || item.id
        })
        return map
      } catch (e) {
        return {}
      }
    },
    async enrichRows (rows) {
      if (!Array.isArray(rows) || !rows.length) return []
      const routeIds = rows.map(row => row.route_id).filter(Boolean)
      const keyIds = rows.map(row => row.api_key_id).filter(Boolean)
      const modelIds = rows.map(row => row.model_id).filter(Boolean)
      const providerIds = rows.map(row => row.provider_id).filter(Boolean)
      const [routeNames, keyNames, modelNames, providerMeta] = await Promise.all([
        fetchAiRoutingNameMap(routeIds, { vm: this }),
        this.fetchVirtualKeyNameMap(keyIds),
        fetchAiModelNameMap(modelIds, { vm: this }),
        fetchAiProviderMetaMap(providerIds, { vm: this }),
      ])
      return rows.map(row => {
        const provider = providerMeta[row.provider_id] || {}
        return {
          ...row,
          route_name: row.route_name || routeNames[row.route_id] || '',
          api_key_name: row.api_key_name || keyNames[row.api_key_id] || '',
          model_name: row.model_name || modelNames[row.model_id] || '',
          provider_name: row.provider_name || provider.name || '',
        }
      })
    },
  },
}
</script>

<style lang="less" scoped>
.rollup-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.rollup-summary-title {
  width: 100%;
  font-size: 12px;
}
.summary-item {
  min-width: 110px;
  padding: 8px 12px;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  background: #fafafa;
}
.summary-label {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
}
.summary-value {
  font-size: 18px;
  font-weight: 500;
  margin-top: 2px;
}
</style>
