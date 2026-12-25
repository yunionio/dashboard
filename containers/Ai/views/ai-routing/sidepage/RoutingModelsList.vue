<template>
  <div class="routing-targets-traffic">
    <page-list
      :list="list"
      :columns="columns"
      :group-actions="groupActions"
      :single-actions="[]"
      :show-searchbox="false">
      <template slot="table-prepend">
        <div class="targets-traffic-overview">
          <a-alert
            type="info"
            show-icon
            class="mb-3"
            :message="$t('aice.aiproxy.routing_traffic.hint')" />
          <div class="traffic-toolbar d-flex align-items-center flex-wrap mb-3">
            <a-radio-group v-model="rangeHours" button-style="solid" size="small">
              <a-radio-button v-for="option in rangeOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </a-radio-button>
            </a-radio-group>
            <a-button
              class="ml-2"
              size="small"
              icon="sync"
              :loading="statsLoading || (list && list.loading)"
              @click="refresh">
              {{ $t('common.refresh') }}
            </a-button>
          </div>
          <a-alert v-if="statsError" type="error" show-icon :message="statsError" class="mb-3" />
          <div class="traffic-summary mb-3">
            <div v-for="item in summaryItems" :key="item.label" class="traffic-summary-card">
              <div class="traffic-summary-label">{{ item.label }}</div>
              <div class="traffic-summary-value">{{ item.value }}</div>
            </div>
          </div>
          <div class="traffic-share-card mb-3">
            <div class="traffic-section-title">{{ $t('aice.aiproxy.routing_traffic.actual_share') }}</div>
            <template v-if="hasTraffic">
              <div class="traffic-share-bar">
                <div
                  v-for="target in barTargets"
                  :key="target.key"
                  class="traffic-share-segment"
                  :title="segmentTitle(target)"
                  :style="segmentStyle(target)" />
              </div>
              <div class="traffic-legend">
                <div v-for="target in legendTargets" :key="target.key" class="traffic-legend-item">
                  <span class="traffic-legend-dot" :style="{ background: target.traffic_color }" />
                  <span class="traffic-legend-name">{{ targetLabel(target) }}</span>
                  <span class="text-color-help">{{ formatTrafficPercent(target.share) }} · {{ formatTrafficCount(target.requests) }}</span>
                </div>
              </div>
            </template>
            <a-empty v-else :description="$t('aice.aiproxy.routing_traffic.empty')" />
          </div>
        </div>
      </template>
    </page-list>
    <div v-if="historyRows.length" class="history-section mt-3">
      <div class="history-title">{{ $t('aice.aiproxy.routing_traffic.history_only') }}</div>
      <a-table
        :columns="historyColumns"
        :data-source="historyRows"
        :pagination="false"
        :row-key="rowKey"
        :scroll="{ x: 1200 }"
        size="small">
        <template v-slot:historyTarget="text, row">
          <div>
            <div class="traffic-target-name">{{ targetLabel(row) }}</div>
            <div v-if="providerName(row)" class="text-color-help">{{ providerName(row) }}</div>
            <a-tag class="mt-1">{{ $t('aice.aiproxy.routing_traffic.history_only') }}</a-tag>
          </div>
        </template>
        <template v-slot:historyLastError="text, row">
          <a-tooltip v-if="row.last_error_message || row.last_error_class" :title="lastErrorDetail(row)">
            <span>
              <a-tag v-if="row.last_error_class" color="red">{{ errorClassLabel(row.last_error_class) }}</a-tag>
              <span v-if="row.last_error_message" class="text-color-help ml-1">{{ truncateErrorMessage(row.last_error_message) }}</span>
            </span>
          </a-tooltip>
          <span v-else>-</span>
        </template>
        <template v-slot:historyActions="text, row">
          <a-button
            class="history-action-button"
            type="link"
            size="small"
            :disabled="!row.target_id"
            @click="viewRequests(row)">
            {{ $t('aice.aiproxy.routing_traffic.view_requests') }}
          </a-button>
        </template>
      </a-table>
    </div>
  </div>
</template>

<script>
import { Manager } from '@/utils/manager'
import Actions from '@/components/PageList/Actions'
import { getAiproxyResourceScope } from '@Ai/constants/aiproxyResources'
import WindowsMixin from '@/mixins/windows'
import ListMixin from '@/mixins/list'
import AiproxyLlmLinkListMixin from '@Ai/mixins/aiproxyLlmLinkListMixin'
import { getAiModelLinkColumn, getAiProviderLinkColumn } from '@Ai/utils/aiproxyLlmLinkColumns'
import { fetchRoutingModelsForRouting } from '@Ai/utils/aiProviderKind'
import { fetchAiModelBriefMap } from '@Ai/utils/aiModelNames'
import { getAiproxyBatchEnabledActions, getAiproxyRowEnabledActions } from '@Ai/utils/aiproxyEnabledActions'
import { getEnabledTableColumn } from '@/utils/common/tableColumn'
import {
  errorClassLabel as formatErrorClassLabel,
  extractAiproxyError,
  unwrapAiproxyActionData,
} from '@Ai/utils/aiproxyFormat'
import {
  buildConfiguredTargetRows,
  buildRouteStatsWindow,
  formatTrafficCount,
  formatTrafficPercent,
  mergeRouteTrafficRows,
  normalizeRouteStats,
  routeTargetTotalTokens,
  routeTrafficColor,
} from '@Ai/utils/aiproxyRouteStats'

function emptyTrafficStats () {
  return normalizeRouteStats({})
}

function truncateText (value, length = 36) {
  const text = String(value || '').trim()
  if (!text) return ''
  return text.length > length ? `${text.slice(0, length)}...` : text
}

export default {
  name: 'AiRoutingModelsList',
  mixins: [WindowsMixin, ListMixin, AiproxyLlmLinkListMixin],
  props: {
    data: { type: Object, required: true },
    id: String,
    detailOnManager: { type: Function, required: true },
  },
  data () {
    return {
      rangeHours: 24,
      statsLoading: false,
      statsError: '',
      statsSeq: 0,
      trafficStats: emptyTrafficStats(),
      mergedRows: [],
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'ai_routing_models',
        getParams: () => ({
          ai_routing_id: this.data.id,
          scope: getAiproxyResourceScope('ai_routing_models', this),
          details: true,
        }),
        fetchDataCb: async response => {
          await this.ensureRoutingModelsResponse(response)
          const rows = response?.data?.data
          if (!Array.isArray(rows) || !rows.length) {
            const stats = await this.fetchTrafficStats()
            const merged = mergeRouteTrafficRows([], stats)
            merged.forEach((row, index) => {
              row.traffic_color = routeTrafficColor(index)
            })
            this.trafficStats = stats
            this.mergedRows = merged
            response.data.data = []
            response.data.total = 0
            return
          }
          await this.enrichRowsWithAiModelLinks(response)
          const briefMap = await fetchAiModelBriefMap(rows.map(row => row.ai_model_id).filter(Boolean), { vm: this })
          rows.forEach(row => {
            const meta = briefMap[row.ai_model_id]
            if (meta) {
              row.ai_provider_id = row.ai_provider_id || meta.providerId || ''
              row.ai_provider_name = row.ai_provider_name || meta.providerName || ''
              row.ai_provider_key = row.ai_provider_key || meta.providerKey || ''
              row.ai_model_name = row.ai_model_name || meta.name || ''
            }
          })
          const stats = await this.fetchTrafficStats()
          const configuredRows = buildConfiguredTargetRows(rows, briefMap)
          const merged = mergeRouteTrafficRows(configuredRows, stats)
          merged.forEach((row, index) => {
            row.traffic_color = routeTrafficColor(index)
          })
          const visibleRows = merged.filter(row => !row.is_history_only)
          this.trafficStats = stats
          this.mergedRows = merged
          response.data.data = visibleRows
          response.data.total = visibleRows.length
          this.markRoutingModelRowsVisible(visibleRows)
        },
      }),
      groupActions: [
        {
          label: this.$t('aice.aiproxy.preview.tab'),
          permission: 'ai_routings_get',
          action: () => {
            if (!this.data?.id) return
            this.createDialog('AiRoutingPreviewDialog', {
              resId: this.data.id,
              data: this.data,
            })
          },
          meta: () => ({ validate: !!this.data?.id }),
        },
        {
          label: this.$t('aice.aiproxy.edit_route_targets'),
          permission: 'ai_routings_update',
          action: () => {
            if (!this.data?.id) return
            this.createDialog('AiRoutingFormDialog', {
              type: 'edit',
              data: [this.data],
              onManager: this.detailOnManager,
              refresh: () => {
                this.list.fetchData()
                this.$bus.$emit('refresh-detail')
              },
            })
          },
          meta: () => ({ validate: !!this.data?.id }),
        },
        ...getAiproxyBatchEnabledActions(this, 'ai_routing_models', this.$t('aice.aiproxy.routing_models')),
        {
          label: this.$t('table.action.delete'),
          permission: 'ai_routing_models_delete',
          requireListSelect: true,
          action: () => {
            this.createDialog('DeleteResDialog', {
              vm: this,
              data: this.list.selectedItems,
              columns: this.columns,
              title: this.$t('table.action.delete'),
              name: this.$t('aice.aiproxy.routing_models'),
              onManager: this.onManager,
            })
          },
          meta: () => this.$getDeleteResult(this.list.selectedItems),
        },
      ],
      singleActions: [
        {
          label: this.$t('aice.aiproxy.routing_traffic.view_requests'),
          action: obj => this.viewRequests(obj),
          meta: obj => ({ validate: !!(obj && obj.target_id) }),
          render: (row, { style, disabled, onClick }) => (
            <a-button type="link" size="small" style={style} disabled={disabled} onClick={onClick}>
              {this.$t('aice.aiproxy.routing_traffic.view_requests')}
            </a-button>
          ),
        },
        {
          label: this.$t('common.more'),
          actions: obj => [
            {
              label: this.$t('aice.aiproxy.routing_model_priority.action'),
              permission: 'ai_routing_models_update',
              action: () => {
                this.createDialog('AiRoutingModelPriorityDialog', {
                  data: [obj],
                  onManager: this.onManager,
                  refresh: () => {
                    this.list.fetchData()
                    this.$bus.$emit('refresh-detail')
                  },
                })
              },
              meta: () => ({ validate: !!obj.id }),
            },
            ...getAiproxyRowEnabledActions(this, obj, 'ai_routing_models', this.$t('aice.aiproxy.routing_models')),
            {
              label: this.$t('table.action.delete'),
              permission: 'ai_routing_models_delete',
              action: () => {
                this.createDialog('DeleteResDialog', {
                  vm: this,
                  data: [obj],
                  columns: this.columns,
                  title: this.$t('table.action.delete'),
                  name: this.$t('aice.aiproxy.routing_models'),
                  onManager: this.onManager,
                })
              },
              meta: () => this.$getDeleteResult(obj),
            },
          ],
        },
      ],
    }
  },
  computed: {
    rangeOptions () {
      return [
        { value: 1, label: this.$t('aice.aiproxy.routing_traffic.range_1h') },
        { value: 24, label: this.$t('aice.aiproxy.routing_traffic.range_24h') },
        { value: 168, label: this.$t('aice.aiproxy.routing_traffic.range_7d') },
        { value: 720, label: this.$t('aice.aiproxy.routing_traffic.range_30d') },
      ]
    },
    barTargets () {
      return this.mergedRows.filter(row => row.share > 0)
    },
    legendTargets () {
      return this.mergedRows.filter(row => row.share > 0 || row.requests > 0)
    },
    hasTraffic () {
      return this.trafficStats.total_requests > 0 && this.barTargets.length > 0
    },
    historyRows () {
      return this.mergedRows.filter(row => row.is_history_only)
    },
    summaryItems () {
      const stats = this.trafficStats
      const successRate = stats.total_requests > 0 ? (stats.total_successes * 100) / stats.total_requests : 0
      return [
        { label: this.$t('aice.aiproxy.routing_traffic.total_requests'), value: formatTrafficCount(stats.total_requests) },
        { label: this.$t('aice.aiproxy.routing_traffic.success_rate'), value: stats.total_requests > 0 ? formatTrafficPercent(successRate) : '-' },
        { label: this.$t('aice.aiproxy.routing_traffic.failures'), value: formatTrafficCount(stats.total_failures) },
        { label: this.$t('aice.aiproxy.routing_traffic.attempts'), value: formatTrafficCount(stats.total_attempts) },
        { label: this.$t('aice.aiproxy.routing_traffic.skipped_count'), value: formatTrafficCount(stats.total_skipped_count) },
        { label: this.$t('aice.aiproxy.routing_traffic.fallback_count'), value: formatTrafficCount(stats.total_fallback_count) },
        { label: this.$t('aice.aiproxy.routing_traffic.tokens'), value: formatTrafficCount(stats.total_tokens) },
      ]
    },
    columns () {
      return [
        getAiModelLinkColumn(this),
        getAiProviderLinkColumn(this),
        { field: 'priority', title: this.$t('aice.aiproxy.target_priority'), width: 90 },
        { field: 'weight', title: this.$t('aice.aiproxy.target_weight'), width: 80 },
        getEnabledTableColumn(),
        {
          field: 'configured_share',
          title: this.$t('aice.aiproxy.routing_traffic.configured_share'),
          width: 120,
          slots: {
            default: ({ row }) => [<span>{formatTrafficPercent(row.configured_share)}</span>],
          },
        },
        {
          field: 'share',
          title: this.$t('aice.aiproxy.routing_traffic.actual_share'),
          width: 170,
          slots: {
            default: ({ row }) => {
              const share = Math.min(100, Math.max(0, Number(row.share) || 0))
              return [
                <div class="target-share-cell">
                  <span class="target-share-text">{formatTrafficPercent(row.share)}</span>
                  <div class="target-share-track">
                    <div class="target-share-fill" style={{ width: `${share}%`, background: row.traffic_color }} />
                  </div>
                </div>,
              ]
            },
          },
        },
        {
          field: 'requests',
          title: this.$t('aice.aiproxy.routing_traffic.requests'),
          width: 100,
          slots: {
            default: ({ row }) => [<span>{formatTrafficCount(row.requests)}</span>],
          },
        },
        {
          field: 'successes',
          title: this.$t('aice.aiproxy.routing_traffic.success_failure'),
          width: 120,
          slots: {
            default: ({ row }) => [<span>{`${formatTrafficCount(row.successes)} / ${formatTrafficCount(row.failures)}`}</span>],
          },
        },
        {
          field: 'attempts',
          title: this.$t('aice.aiproxy.routing_traffic.attempts'),
          width: 110,
          slots: {
            default: ({ row }) => [<span>{formatTrafficCount(row.attempts)}</span>],
          },
        },
        {
          field: 'attempt_successes',
          title: this.$t('aice.aiproxy.routing_traffic.attempt_success_failure'),
          width: 130,
          slots: {
            default: ({ row }) => [<span>{`${formatTrafficCount(row.attempt_successes)} / ${formatTrafficCount(row.attempt_failures)}`}</span>],
          },
        },
        {
          field: 'skipped_count',
          title: `${this.$t('aice.aiproxy.routing_traffic.skipped_count')} / ${this.$t('aice.aiproxy.routing_traffic.fallback_count')}`,
          width: 140,
          slots: {
            default: ({ row }) => [<span>{`${formatTrafficCount(row.skipped_count)} / ${formatTrafficCount(row.fallback_count)}`}</span>],
          },
        },
        {
          field: 'latency_avg_ms',
          title: this.$t('aice.aiproxy.routing_traffic.latency'),
          width: 150,
          slots: {
            default: ({ row }) => [<span>{row.requests > 0 ? `${Math.round(row.latency_avg_ms)}ms / ${row.latency_max_ms}ms` : '-'}</span>],
          },
        },
        {
          field: 'uncached_input_tokens',
          title: this.$t('aice.aiproxy.routing_traffic.tokens'),
          width: 110,
          slots: {
            default: ({ row }) => [<span>{formatTrafficCount(routeTargetTotalTokens(row))}</span>],
          },
        },
        {
          field: 'last_error_class',
          title: this.$t('aice.aiproxy.routing_traffic.last_error'),
          width: 190,
          slots: {
            default: ({ row }) => {
              if (!row.last_error_message && !row.last_error_class) return [<span>-</span>]
              return [
                <span title={this.lastErrorDetail(row)}>
                  {row.last_error_class ? <a-tag color="red">{this.errorClassLabel(row.last_error_class)}</a-tag> : null}
                  {row.last_error_message ? <span class="text-color-help ml-1">{truncateText(row.last_error_message)}</span> : null}
                </span>,
              ]
            },
          },
        },
        {
          field: '_action',
          className: 'routing-action-column',
          title: this.$t('table.title._action'),
          width: 120,
          minWidth: 120,
          resizable: false,
          fixed: 'right',
          slots: {
            default: ({ row }) => [
              this.$createElement('div', { class: 'routing-action-cell' }, [
                this.$createElement(Actions, {
                  props: {
                    options: this.singleActions,
                    row,
                    buttonType: 'link',
                    buttonSize: 'small',
                    buttonStyle: {
                      fontSize: '14px',
                    },
                  },
                }),
              ]),
            ],
          },
        },
      ]
    },
    historyColumns () {
      return [
        {
          title: this.$t('aice.aiproxy.routing_traffic.target'),
          dataIndex: 'target_id',
          width: 260,
          scopedSlots: { customRender: 'historyTarget' },
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.requests'),
          dataIndex: 'requests',
          width: 100,
          customRender: (_, row) => formatTrafficCount(row.requests),
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.actual_share'),
          dataIndex: 'share',
          width: 110,
          customRender: (_, row) => formatTrafficPercent(row.share),
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.success_failure'),
          dataIndex: 'successes',
          width: 120,
          customRender: (_, row) => `${formatTrafficCount(row.successes)} / ${formatTrafficCount(row.failures)}`,
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.attempts'),
          dataIndex: 'attempts',
          width: 110,
          customRender: (_, row) => formatTrafficCount(row.attempts),
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.latency'),
          dataIndex: 'latency_avg_ms',
          width: 150,
          customRender: (_, row) => row.requests > 0 ? `${Math.round(row.latency_avg_ms)}ms / ${row.latency_max_ms}ms` : '-',
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.tokens'),
          dataIndex: 'uncached_input_tokens',
          width: 110,
          customRender: (_, row) => formatTrafficCount(routeTargetTotalTokens(row)),
        },
        {
          title: this.$t('aice.aiproxy.routing_traffic.last_error'),
          dataIndex: 'last_error_class',
          width: 170,
          scopedSlots: { customRender: 'historyLastError' },
        },
        {
          title: this.$t('common.action'),
          dataIndex: 'actions',
          width: 140,
          fixed: 'right',
          scopedSlots: { customRender: 'historyActions' },
        },
      ]
    },
  },
  watch: {
    'data.id' (id, prev) {
      if (id && id !== prev) {
        this.list.fetchData()
      }
    },
    rangeHours () {
      if (this.data?.id) {
        this.list.fetchData()
      }
    },
  },
  created () {
    if (this.data?.id) {
      this.list.fetchData()
    }
  },
  activated () {
    this.syncAiModelNamesForList()
    this.syncAiproxyLlmLinkNamesForList({ withDeployment: true })
    this.ensureRoutingModelListRowsVisible()
  },
  methods: {
    formatTrafficPercent,
    formatTrafficCount,
    routeTargetTotalTokens,
    refresh () {
      if (this.data?.id) {
        this.list.fetchData()
      }
    },
    rowKey (row) {
      return row.key
    },
    targetLabel (row) {
      return row.model_key || row.model_name || row.ai_model_name || row.ai_model_id || row.target_id || '-'
    },
    providerName (row) {
      const name = row.provider_name || row.ai_provider_name || ''
      const key = row.provider_key || row.ai_provider_key || ''
      if (name && key && name !== key) return `${name} (${key})`
      return name || key || row.provider_id || row.ai_provider_id || ''
    },
    trafficColor (row) {
      const index = this.mergedRows.findIndex(item => item.key === row.key)
      return routeTrafficColor(index >= 0 ? index : 0)
    },
    segmentStyle (target) {
      return {
        width: `${Math.max(0, Number(target.share) || 0)}%`,
        background: target.traffic_color || this.trafficColor(target),
      }
    },
    segmentTitle (row) {
      return `${this.targetLabel(row)} ${formatTrafficPercent(row.share)} (${formatTrafficCount(row.requests)})`
    },
    errorClassLabel (value) {
      return formatErrorClassLabel(value, this)
    },
    lastErrorDetail (row) {
      return [row.last_error_class ? this.errorClassLabel(row.last_error_class) : '', row.last_error_message].filter(Boolean).join('\n')
    },
    truncateErrorMessage (value) {
      return truncateText(value, 36)
    },
    viewRequests (row) {
      if (!row || !row.target_id) return
      this.$emit('view-requests', {
        targetId: row.target_id,
        mode: row.requests > 0 ? 'final' : 'attempt',
      })
    },
    async fetchTrafficStats () {
      const routeId = this.data?.id
      if (!routeId) {
        this.trafficStats = emptyTrafficStats()
        this.statsError = ''
        return this.trafficStats
      }
      const seq = ++this.statsSeq
      this.statsLoading = true
      this.statsError = ''
      try {
        const res = await new Manager('ai_routings').performAction({
          id: routeId,
          action: 'target-stats',
          data: buildRouteStatsWindow(this.rangeHours),
        })
        if (seq !== this.statsSeq || this._isDestroyed) return this.trafficStats
        const stats = normalizeRouteStats(unwrapAiproxyActionData(res, 'ai_routing'))
        this.trafficStats = stats
        return stats
      } catch (e) {
        if (seq !== this.statsSeq || this._isDestroyed) return this.trafficStats
        this.trafficStats = emptyTrafficStats()
        this.statsError = extractAiproxyError(e) || this.$t('common.error')
        return this.trafficStats
      } finally {
        if (seq === this.statsSeq && !this._isDestroyed) {
          this.statsLoading = false
        }
      }
    },
    markRoutingModelRowsVisible (rows) {
      ;(rows || []).forEach(row => {
        if (row) row.isDataShow = true
      })
    },
    ensureRoutingModelListRowsVisible () {
      Object.keys(this.list?.data || {}).forEach(key => {
        const row = this.list.data[key]?.data
        if (row && !row.isDataShow) {
          this.$set(row, 'isDataShow', true)
        }
      })
    },
    async ensureRoutingModelsResponse (response) {
      if (!response?.data) return
      let rows = response.data.data
      const routingId = this.data?.id
      if (routingId && (!Array.isArray(rows) || !rows.length)) {
        const embedded = Array.isArray(this.data?.routing_models) ? this.data.routing_models : []
        if (embedded.length) {
          rows = embedded
        } else {
          rows = await fetchRoutingModelsForRouting(routingId, this)
        }
        if (rows?.length) {
          response.data.data = rows
          response.data.total = rows.length
        }
      }
    },
  },
}
</script>

<style lang="less" scoped>
.routing-targets-traffic {
  min-width: 0;
}
.targets-traffic-overview {
  padding-top: 8px;
}
.traffic-toolbar {
  gap: 0;
}
.traffic-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 12px;
}
.traffic-summary-card {
  padding: 12px;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  background: #fafafa;
}
.traffic-summary-label {
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  margin-bottom: 4px;
}
.traffic-summary-value {
  font-size: 20px;
  font-weight: 600;
  line-height: 28px;
}
.traffic-share-card {
  padding: 12px;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
}
.traffic-section-title {
  font-weight: 500;
  margin-bottom: 10px;
}
.traffic-share-bar {
  display: flex;
  width: 100%;
  height: 18px;
  overflow: hidden;
  border-radius: 4px;
  background: #f0f0f0;
}
.traffic-share-segment {
  height: 100%;
  min-width: 2px;
  transition: width 0.2s ease;
}
.traffic-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-top: 10px;
}
.traffic-legend-item {
  display: inline-flex;
  align-items: center;
  font-size: 13px;
}
.traffic-legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  margin-right: 6px;
  flex-shrink: 0;
}
.traffic-legend-name {
  margin-right: 6px;
}
.traffic-target-name {
  font-weight: 500;
}
.target-share-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.target-share-text {
  width: 44px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}
.target-share-track {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  overflow: hidden;
  background: #f0f0f0;
}
.target-share-fill {
  height: 100%;
  border-radius: 3px;
}
.routing-targets-traffic {
  ::v-deep .vxe-body--column.routing-action-column {
    height: 48px !important;
    padding: 0 !important;
    .vxe-cell {
      display: flex;
      align-items: center;
      height: 48px;
      max-height: none !important;
    }
  }
}
.routing-action-cell {
  display: flex;
  align-items: center;
  height: 48px;
  white-space: nowrap;
  ::v-deep > div {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    height: 36px;
    flex-wrap: nowrap !important;
  }
  ::v-deep .ant-btn {
    height: 18px;
    padding: 0 4px 0 0;
    font-size: 13px;
    line-height: 18px;
    white-space: nowrap;
  }
  ::v-deep .ant-btn-link {
    padding-top: 0;
    padding-bottom: 0;
  }
  ::v-deep .ml-2 {
    margin-left: 0 !important;
  }
}
.history-action-button {
  white-space: nowrap;
}
.history-section {
  padding: 0 4px;
}
.history-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
}
</style>
