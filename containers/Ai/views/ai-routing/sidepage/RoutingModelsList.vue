<template>
  <div class="routing-targets-traffic p-3">
    <div class="targets-traffic-overview">
      <a-alert
        type="info"
        show-icon
        class="mb-3"
        :message="$t('aice.aiproxy.routing_traffic.hint')" />
      <div class="traffic-toolbar d-flex align-items-center flex-wrap mb-3">
        <a-button
          class="flex-shrink-0"
          :disabled="statsLoading || (list && list.loading)"
          @click="refresh">
          <icon v-if="statsLoading || (list && list.loading)" type="refresh" spin />
          <icon v-else type="refresh" />
        </a-button>
        <a-radio-group v-model="rangeHours" class="traffic-range-group">
          <a-radio-button v-for="option in rangeOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </a-radio-button>
        </a-radio-group>
      </div>
      <a-alert v-if="statsError" type="error" show-icon :message="statsError" class="mb-3" />
      <routing-traffic-summary :stats="trafficStats" class="mb-3" />
      <div v-if="hasTraffic" class="traffic-share-card">
        <div class="traffic-section-title">{{ $t('aice.aiproxy.routing_traffic.actual_share') }}</div>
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
      </div>
    </div>
    <page-list
      :list="list"
      :columns="columns"
      :group-actions="groupActions"
      :single-actions="[]"
      :show-searchbox="false"
      :show-sync="false" />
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
import { getAiproxyBatchEnabledActions } from '@Ai/utils/aiproxyEnabledActions'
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
  routeTokenBreakdown,
  routeTrafficColor,
} from '@Ai/utils/aiproxyRouteStats'
import RoutingTrafficSummary from './components/RoutingTrafficSummary'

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
  components: { RoutingTrafficSummary },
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
      /** 路由模型配置行（不含时间窗流量），用于切换时间时只重拉 stats */
      configuredTargetRows: [],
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
            this.configuredTargetRows = []
            const stats = await this.fetchTrafficStats()
            await this.applyTrafficMergeToList([], stats)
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
          this.configuredTargetRows = buildConfiguredTargetRows(rows, briefMap)
          const visibleRows = await this.applyTrafficMergeToList(this.configuredTargetRows, stats)
          response.data.data = visibleRows
          response.data.total = visibleRows.length
        },
      }),
      groupActions: [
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
          meta: () => ({
            validate: !!this.data?.id,
            buttonType: 'primary',
          }),
        },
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
    columns () {
      const enabledColumn = getEnabledTableColumn({
        title: this.$t('aice.aiproxy.routing_traffic.col_enabled'),
        minWidth: 80,
      })
      enabledColumn.slots = {
        ...(enabledColumn.slots || {}),
        header: this.renderColumnHeader(this.$t('aice.aiproxy.routing_traffic.col_enabled_tip')),
      }
      return [
        getAiModelLinkColumn(this),
        getAiProviderLinkColumn(this),
        {
          field: 'routing_config',
          title: this.$t('aice.aiproxy.routing_traffic.col_routing_config'),
          width: 210,
          slots: {
            header: this.renderColumnHeader(this.$t('aice.aiproxy.routing_traffic.col_routing_config_tip')),
            default: ({ row }) => [
              <div class="routing-config-cell">
                <div class="routing-config-main">
                  <span class="routing-priority-tag">
                    {this.$t('aice.aiproxy.routing_traffic.col_priority')} {row.priority ?? '-'}
                  </span>
                  <span class="routing-weight-text">
                    {this.$t('aice.aiproxy.routing_traffic.col_weight')} {row.weight ?? '-'}
                  </span>
                </div>
                <div class="routing-config-share">
                  <span class="routing-config-share-text">
                    {this.$t('aice.aiproxy.routing_traffic.col_configured_share')} {formatTrafficPercent(row.configured_share)}
                  </span>
                </div>
              </div>,
            ],
          },
        },
        enabledColumn,
        {
          field: 'health_status',
          title: this.$t('aice.aiproxy.routing_traffic.col_health_status'),
          width: 240,
          slots: {
            header: this.renderColumnHeader(this.$t('aice.aiproxy.routing_traffic.col_health_status_tip')),
            default: ({ row }) => {
              const health = this.targetHealthMeta(row)
              if (!health) return [<span>-</span>]
              const cell = (
                <div class="routing-health-cell">
                  <div class="routing-health-main">
                    <a-tag color={health.color}>{health.label}</a-tag>
                    {health.reason ? <span class="routing-health-reason">{health.reason}</span> : null}
                  </div>
                  {health.detail ? <div class="routing-health-detail">{health.detail}</div> : null}
                </div>
              )
              if (!health.tooltip) return [cell]
              return [
                <a-tooltip
                  title={health.tooltip}
                  overlayStyle={{ whiteSpace: 'pre-line', maxWidth: '420px' }}>
                  {cell}
                </a-tooltip>,
              ]
            },
          },
        },
        {
          field: 'share',
          title: this.$t('aice.aiproxy.routing_traffic.col_actual_share'),
          width: 150,
          slots: {
            header: this.renderColumnHeader(this.$t('aice.aiproxy.routing_traffic.col_actual_share_tip')),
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
          title: this.$t('aice.aiproxy.routing_traffic.col_requests'),
          width: 80,
          showOverflow: false,
          slots: {
            header: this.renderColumnHeader(this.$t('aice.aiproxy.routing_traffic.col_requests_tip')),
            default: ({ row }) => [
              this.renderCellTip(formatTrafficCount(row.requests), this.requestTooltip(row)),
            ],
          },
        },
        {
          field: 'success_rate',
          title: this.$t('aice.aiproxy.routing_traffic.col_success_rate'),
          width: 90,
          showOverflow: false,
          slots: {
            header: this.renderColumnHeader(this.$t('aice.aiproxy.routing_traffic.col_success_rate_tip')),
            default: ({ row }) => [
              this.renderCellTip(this.successRateText(row), this.requestTooltip(row)),
            ],
          },
          formatter: ({ row }) => this.successRateText(row),
        },
        {
          field: 'attempts',
          title: this.$t('aice.aiproxy.routing_traffic.col_attempts'),
          width: 80,
          showOverflow: false,
          slots: {
            header: this.renderColumnHeader(this.$t('aice.aiproxy.routing_traffic.col_attempts_tip')),
            default: ({ row }) => [
              this.renderCellTip(formatTrafficCount(row.attempts), this.attemptTooltip(row)),
            ],
          },
          formatter: ({ row }) => formatTrafficCount(row.attempts),
        },
        {
          field: 'fallback_count',
          title: this.$t('aice.aiproxy.routing_traffic.col_fallback_count'),
          width: 80,
          showOverflow: false,
          slots: {
            header: this.renderColumnHeader(this.$t('aice.aiproxy.routing_traffic.col_fallback_count_tip')),
            default: ({ row }) => [
              this.renderCellTip(formatTrafficCount(row.fallback_count), this.fallbackTooltip(row)),
            ],
          },
          formatter: ({ row }) => formatTrafficCount(row.fallback_count),
        },
        {
          field: 'latency_avg_ms',
          title: this.$t('aice.aiproxy.routing_traffic.col_latency'),
          width: 120,
          slots: {
            header: this.renderColumnHeader(this.$t('aice.aiproxy.routing_traffic.col_latency_tip')),
            default: ({ row }) => [<span>{row.requests > 0 ? `${Math.round(row.latency_avg_ms)}ms / ${row.latency_max_ms}ms` : '-'}</span>],
          },
        },
        {
          field: 'uncached_input_tokens',
          title: this.$t('aice.aiproxy.routing_traffic.col_tokens'),
          width: 90,
          showOverflow: false,
          slots: {
            header: this.renderColumnHeader(this.$t('aice.aiproxy.routing_traffic.col_tokens_tip')),
            default: ({ row }) => [
              this.renderCellTip(formatTrafficCount(routeTargetTotalTokens(row)), this.tokenTooltip(row)),
            ],
          },
          formatter: ({ row }) => formatTrafficCount(routeTargetTotalTokens(row)),
        },
        {
          field: 'last_error_class',
          title: this.$t('aice.aiproxy.routing_traffic.col_last_error'),
          width: 190,
          slots: {
            header: this.renderColumnHeader(this.$t('aice.aiproxy.routing_traffic.col_last_error_tip')),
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
          title: () => this.renderHeaderNode(
            this.$t('aice.aiproxy.routing_traffic.col_target'),
            this.$t('aice.aiproxy.routing_traffic.target'),
          ),
          dataIndex: 'target_id',
          width: 240,
          scopedSlots: { customRender: 'historyTarget' },
        },
        {
          title: () => this.renderHeaderNode(
            this.$t('aice.aiproxy.routing_traffic.col_requests'),
            this.$t('aice.aiproxy.routing_traffic.col_requests_tip'),
          ),
          dataIndex: 'requests',
          width: 90,
          customRender: (_, row) => this.renderCellTip(formatTrafficCount(row.requests), this.requestTooltip(row)),
        },
        {
          title: () => this.renderHeaderNode(
            this.$t('aice.aiproxy.routing_traffic.col_actual_share'),
            this.$t('aice.aiproxy.routing_traffic.col_actual_share_tip'),
          ),
          dataIndex: 'share',
          width: 100,
          customRender: (_, row) => formatTrafficPercent(row.share),
        },
        {
          title: () => this.renderHeaderNode(
            this.$t('aice.aiproxy.routing_traffic.col_success_rate'),
            this.$t('aice.aiproxy.routing_traffic.col_success_rate_tip'),
          ),
          dataIndex: 'success_rate',
          width: 100,
          customRender: (_, row) => this.renderCellTip(this.successRateText(row), this.requestTooltip(row)),
        },
        {
          title: () => this.renderHeaderNode(
            this.$t('aice.aiproxy.routing_traffic.col_attempts'),
            this.$t('aice.aiproxy.routing_traffic.col_attempts_tip'),
          ),
          dataIndex: 'attempts',
          width: 90,
          customRender: (_, row) => this.renderCellTip(formatTrafficCount(row.attempts), this.attemptTooltip(row)),
        },
        {
          title: () => this.renderHeaderNode(
            this.$t('aice.aiproxy.routing_traffic.col_latency'),
            this.$t('aice.aiproxy.routing_traffic.col_latency_tip'),
          ),
          dataIndex: 'latency_avg_ms',
          width: 130,
          customRender: (_, row) => row.requests > 0 ? `${Math.round(row.latency_avg_ms)}ms / ${row.latency_max_ms}ms` : '-',
        },
        {
          title: () => this.renderHeaderNode(
            this.$t('aice.aiproxy.routing_traffic.col_tokens'),
            this.$t('aice.aiproxy.routing_traffic.col_tokens_tip'),
          ),
          dataIndex: 'uncached_input_tokens',
          width: 100,
          customRender: (_, row) => this.renderCellTip(formatTrafficCount(routeTargetTotalTokens(row)), this.tokenTooltip(row)),
        },
        {
          title: () => this.renderHeaderNode(
            this.$t('aice.aiproxy.routing_traffic.col_last_error'),
            this.$t('aice.aiproxy.routing_traffic.col_last_error_tip'),
          ),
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
        this.refreshTrafficOnly()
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
    renderHeaderNode (title, tooltip) {
      const header = (
        <span class="table-column-header">
          <span>{title}</span>
          {tooltip ? <a-icon type="question-circle" class="table-column-header-icon" /> : null}
        </span>
      )
      if (!tooltip) return header
      return (
        <a-tooltip
          title={tooltip}
          overlayStyle={{ whiteSpace: 'pre-line', maxWidth: '360px' }}>
          {header}
        </a-tooltip>
      )
    },
    renderColumnHeader (tooltip) {
      return ({ column }) => [this.renderHeaderNode(column?.title, tooltip)]
    },
    renderCellTip (text, tooltip) {
      return (
        <a-tooltip
          title={tooltip}
          overlayStyle={{ whiteSpace: 'pre-line', maxWidth: '360px' }}>
          <span class="routing-cell-tip">{text}</span>
        </a-tooltip>
      )
    },
    routeTargetTotalTokens,
    async applyTrafficMergeToList (configuredRows, stats) {
      const merged = mergeRouteTrafficRows(configuredRows || [], stats)
      merged.forEach((row, index) => {
        row.traffic_color = routeTrafficColor(index)
      })
      const visibleRows = merged.filter(row => !row.is_history_only)
      this.trafficStats = stats
      this.mergedRows = merged
      this.markRoutingModelRowsVisible(visibleRows)
      if (this.list && typeof this.list.wrapData === 'function' && typeof this.list.pageRender === 'function') {
        const allData = this.list.wrapData(visibleRows)
        await this.list.pageRender(allData)
        this.list.total = visibleRows.length
      }
      return visibleRows
    },
    async refreshTrafficOnly () {
      if (!this.data?.id) return
      const stats = await this.fetchTrafficStats()
      if (this._isDestroyed) return
      await this.applyTrafficMergeToList(this.configuredTargetRows, stats)
    },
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
    successRateText (row) {
      const requests = Number(row?.requests) || 0
      if (requests <= 0) return '-'
      const successes = Number(row?.successes) || 0
      return formatTrafficPercent((successes * 100) / requests)
    },
    parseHealthReason (value) {
      const raw = String(value || '').trim()
      if (!raw) return { reasonCode: '', detail: '' }
      const match = raw.match(/^([a-z][a-z0-9_]*):\s*([\s\S]*)$/)
      if (match) {
        return { reasonCode: match[1], detail: match[2].trim() }
      }
      if (/^[a-z][a-z0-9_]*$/.test(raw)) {
        return { reasonCode: raw, detail: '' }
      }
      return { reasonCode: '', detail: raw }
    },
    healthReasonLabel (reason) {
      if (!reason) return ''
      const key = `aice.aiproxy.target_health_reason.${reason}`
      if (this.$te && this.$te(key)) return this.$t(key)
      const label = this.$t(key)
      return label === key ? reason : label
    },
    targetHealthMeta (row) {
      const status = String(row?.health_status || '').trim().toLowerCase()
      if (!status) return null
      if (status === 'available') {
        return {
          color: 'green',
          label: this.$t('aice.aiproxy.effective_status.available'),
          reason: '',
          detail: '',
          tooltip: '',
        }
      }
      if (status !== 'unavailable') return null
      const { reasonCode, detail } = this.parseHealthReason(row?.health_reason)
      const reason = reasonCode ? this.healthReasonLabel(reasonCode) : ''
      return {
        color: 'red',
        label: this.$t('aice.aiproxy.effective_status.unavailable'),
        reason,
        detail,
        tooltip: [reason, detail].filter(Boolean).join('\n'),
      }
    },
    requestTooltip (row) {
      return [
        `${this.$t('aice.aiproxy.observability.successes')}: ${formatTrafficCount(row?.successes)}`,
        `${this.$t('aice.aiproxy.observability.failures')}: ${formatTrafficCount(row?.failures)}`,
      ].join('\n')
    },
    attemptTooltip (row) {
      const lines = [
        `${this.$t('aice.aiproxy.routing_traffic.attempt_successes')}: ${formatTrafficCount(row?.attempt_successes)}`,
        `${this.$t('aice.aiproxy.routing_traffic.attempt_failures')}: ${formatTrafficCount(row?.attempt_failures)}`,
      ]
      const skipped = Number(row?.skipped_count) || 0
      if (skipped > 0) {
        lines.push(`${this.$t('aice.aiproxy.routing_traffic.skipped_count')}: ${formatTrafficCount(skipped)}`)
      }
      return lines.join('\n')
    },
    tokenTooltip (row) {
      const tokens = routeTokenBreakdown({ targets: [row] })
      const lines = [
        `${this.$t('aice.aiproxy.routing_traffic.token_uncached_input')}: ${formatTrafficCount(tokens.uncachedInput)}`,
        `${this.$t('aice.aiproxy.routing_traffic.token_cached_read')}: ${formatTrafficCount(tokens.cachedRead)}`,
        `${this.$t('aice.aiproxy.routing_traffic.token_cache_write')}: ${formatTrafficCount(tokens.cacheWrite)}`,
        `${this.$t('aice.aiproxy.routing_traffic.token_output')}: ${formatTrafficCount(tokens.output)}`,
      ]
      if (tokens.reasoning > 0) {
        lines.push(`${this.$t('aice.aiproxy.routing_traffic.token_reasoning')}: ${formatTrafficCount(tokens.reasoning)}`)
      }
      return lines.join('\n')
    },
    fallbackTooltip (row) {
      const lines = [
        `${this.$t('aice.aiproxy.routing_traffic.fallback_count')}: ${formatTrafficCount(row?.fallback_count)}`,
      ]
      const skipped = Number(row?.skipped_count) || 0
      if (skipped > 0) {
        lines.push(`${this.$t('aice.aiproxy.routing_traffic.skipped_count')}: ${formatTrafficCount(skipped)}`)
      }
      const healthSkipped = Number(row?.health_skipped_count) || 0
      if (healthSkipped > 0) {
        lines.push(`${this.$t('aice.aiproxy.observability.health_skipped')}: ${formatTrafficCount(healthSkipped)}`)
      }
      return lines.join('\n')
    },
    lastErrorDetail (row) {
      return [row.last_error_class ? this.errorClassLabel(row.last_error_class) : '', row.last_error_message].filter(Boolean).join('\n')
    },
    truncateErrorMessage (value) {
      return truncateText(value, 36)
    },
    viewRequests (row) {
      if (!row || !row.target_id) return
      const modelLabel = this.targetLabel(row)
      const provider = this.providerName(row)
      const targetLabel = provider && provider !== modelLabel ? `${modelLabel} · ${provider}` : modelLabel
      this.$emit('view-requests', {
        targetId: row.target_id,
        mode: row.requests > 0 ? 'final' : 'attempt',
        targetLabel,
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
  margin-bottom: 16px;
}
.traffic-toolbar {
  gap: 0;
}

.traffic-range-group {
  margin-left: 8px;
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
.routing-health-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.routing-health-main {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.routing-health-main ::v-deep .ant-tag {
  margin-right: 0;
}
.routing-health-reason {
  color: rgba(0, 0, 0, 0.65);
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.routing-health-detail {
  color: rgba(0, 0, 0, 0.45);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.routing-config-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.routing-config-main {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.routing-priority-tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 6px;
  color: #1890ff;
  background: #e6f7ff;
  border: 1px solid #91d5ff;
  border-radius: 3px;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
}
.routing-weight-text {
  color: rgba(0, 0, 0, 0.65);
  font-size: 12px;
  white-space: nowrap;
}
.routing-config-share {
  min-width: 0;
}
.routing-config-share-text {
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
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
  ::v-deep .vxe-table--body .vxe-body--column.table--td-auto-height {
    height: 68px !important;
    padding: 8px 0 !important;
    overflow: hidden;
    vertical-align: middle;
    .vxe-cell {
      max-height: none !important;
    }
  }
  ::v-deep .vxe-table--body .vxe-body--column.routing-action-column {
    height: 68px !important;
    padding: 8px 0 !important;
    vertical-align: middle;
    .vxe-cell {
      display: flex;
      align-items: center;
      height: 100%;
      max-height: none !important;
    }
  }
}
.routing-action-cell {
  display: flex;
  align-items: center;
  height: 100%;
  white-space: nowrap;
  ::v-deep > div {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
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

::v-deep .routing-cell-tip {
  cursor: help;
}
::v-deep .routing-cell-tip:hover {
  color: #1890ff;
}
::v-deep .table-column-header {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  cursor: help;
}
::v-deep .table-column-header-icon {
  margin-left: 3px;
  color: rgba(0, 0, 0, 0.35);
  font-size: 12px;
}
::v-deep .table-column-header:hover .table-column-header-icon {
  color: #1890ff;
}
</style>
