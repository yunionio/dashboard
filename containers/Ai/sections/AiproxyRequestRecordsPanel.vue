<template>
  <div class="aiproxy-request-records-panel">
    <a-alert
      v-if="truncated"
      type="warning"
      show-icon
      class="mb-2"
      :message="$t('aice.aiproxy.usage.truncated_title')"
      :description="$t('aice.aiproxy.usage.truncated_desc')" />
    <a-alert
      v-if="hasAttemptFilter"
      type="info"
      show-icon
      class="mb-2"
      :message="attemptFilterMessage" />
    <page-list
      :list="list"
      :columns="columns"
      :export-data-options="exportDataOptions"
      :show-searchbox="true"
      :show-single-actions="true"
      :single-actions="singleActions"
      :group-actions="[]">
      <template v-slot:group-actions-prepend>
        <date-time
          ref="usageDateTime"
          :key="usageDateTimeKey"
          class="aiproxy-request-record-date-time ml-2"
          start="start"
          end="end"
          :timeOpts="usageTimeOpts"
          :defaultDateMode="usageDefaultDateMode"
          :defaultTime="usageDefaultTime"
          :disableLocalTime="true"
          :disableLocalTimeSet="true"
          :timeToEnd="false"
          :canSelectTodayAfter="false"
          paramTimeFormatter="custom"
          :timeFormatter="formatUsageTime"
          @update:getParams="onUsageDateParamsChange"
          @refresh="onUsageDateRefresh" />
      </template>
    </page-list>
  </div>
</template>

<script>
import moment from 'moment'
import DateTime from '@/components/DateTime'
import ListMixin from '@/mixins/list'
import WindowsMixin from '@/mixins/windows'
import { getTimeTableColumn } from '@/utils/common/tableColumn'
import {
  cacheHitRateBreakdown,
  errorClassLabel as formatErrorClassLabel,
  fallbackReasonLabel as formatFallbackReasonLabel,
  formatCacheHitRate,
  formatTokensPerSecond,
  formatTtft,
  forwardAdapterLabel as formatForwardAdapterLabel,
  forwardModeLabel as formatForwardModeLabel,
  httpRequestLabel,
  outputSpeedUnavailableReason,
  outputTokensPerSecond,
  parseJsonSafe,
  requestGenerationMs,
  requestStatusLabel,
} from '@Ai/utils/aiproxyFormat'
import { getAiproxyResourceScope } from '@Ai/constants/aiproxyResources'
import {
  buildAiproxyRequestRecordFilterOptions,
  defaultAiproxyRequestRecordListFilter,
  mergeAiproxyRequestRecordQueryParams,
  omittedAiproxyRequestRecordFilterKeys,
  AIPROXY_REQUEST_RECORD_MIRROR_COLUMN_FIELDS,
} from '@Ai/utils/aiproxyRequestRecordListFilters'

export default {
  name: 'AiproxyRequestRecordsPanel',
  components: { DateTime },
  mixins: [WindowsMixin, ListMixin],
  props: {
    id: {
      type: String,
      default: 'AiproxyRequestRecordsPanel',
    },
    /** Fixed list query params (route_id, api_key_id, provider_id, target_id, …). */
    params: {
      type: Object,
      default: () => ({}),
    },
    /** Optional external time window (e.g. usage analysis page). */
    timeFilters: {
      type: Object,
      default: null,
    },
    refreshKey: {
      type: Number,
      default: 0,
    },
  },
  data () {
    const baseTimeFilters = { range: '1d', start: '', end: '', timezone: '' }
    const externalTimeFilters = this.timeFilters
    const initialTimeFilters = (externalTimeFilters && typeof externalTimeFilters === 'object')
      ? { ...baseTimeFilters, ...externalTimeFilters }
      : baseTimeFilters
    return {
      attemptFilterLabel: '',
      truncated: false,
      usageTimeFilters: initialTimeFilters,
      usageDateTimeReady: false,
      ignoreUsageDateTimeEmit: false,
      requestRecordApiKeyNameToId: {},
      requestRecordCredentialNameToId: {},
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'ai_request_records',
        idKey: 'request_id',
        filter: defaultAiproxyRequestRecordListFilter(),
        filterOptions: buildAiproxyRequestRecordFilterOptions(this, {
          omitKeys: omittedAiproxyRequestRecordFilterKeys(this.params),
        }),
        genParamsCb: params => this.genListFilterParams(params),
        getParams: () => this.getRequestRecordOptionParams(),
        fetchDataCb: response => {
          this.updateAttemptFilterLabel(response)
          this.updateTruncated(response)
        },
        hiddenColumns: AIPROXY_REQUEST_RECORD_MIRROR_COLUMN_FIELDS,
      }),
      columns: [
        getTimeTableColumn({
          field: 'started_at',
          title: this.$t('aice.aiproxy.observability.time'),
          minWidth: 150,
          vm: this,
        }),
        {
          field: 'request_id',
          title: this.$t('aice.aiproxy.request_id'),
          minWidth: 180,
          formatter: ({ row }) => row.request_id || '-',
        },
        {
          field: 'path',
          title: this.$t('aice.aiproxy.observability.request'),
          minWidth: 220,
          slots: {
            default: ({ row }) => {
              const label = httpRequestLabel(row)
              if (label === '-') return [<span>-</span>]
              return [<a-tooltip title={label}><span>{label}</span></a-tooltip>]
            },
          },
          formatter: ({ row }) => httpRequestLabel(row),
        },
        {
          field: 'forward_mode',
          title: this.$t('aice.aiproxy.observability.forward_mode'),
          width: 130,
          slots: {
            default: ({ row }) => {
              if (!row.forward_mode) return [<span>-</span>]
              const color = row.forward_mode === 'direct' ? 'green' : 'orange'
              const label = this.forwardModeLabel(row.forward_mode)
              const adapter = row.forward_adapter ? this.forwardAdapterLabel(row.forward_adapter) : ''
              const tag = <a-tag color={color}>{label}</a-tag>
              if (!adapter) return [tag]
              return [
                <a-tooltip title={`${this.$t('aice.aiproxy.observability.forward_adapter')}: ${adapter}`}>
                  {tag}
                </a-tooltip>,
              ]
            },
          },
          formatter: ({ row }) => this.forwardModeLabel(row.forward_mode),
        },
        {
          field: 'status',
          title: this.$t('aice.aiproxy.observability.status'),
          width: 110,
          slots: {
            default: ({ row }) => {
              const color = row.status === 'success' ? 'green' : row.status === 'degraded' ? 'orange' : 'red'
              return [
                <a-tag color={color}>{requestStatusLabel(row.status, this)}</a-tag>,
                row.is_test ? <a-tag color="blue">{this.$t('aice.aiproxy.observability.is_test')}</a-tag> : null,
              ]
            },
          },
          formatter: ({ row }) => requestStatusLabel(row.status, this),
        },
        {
          field: 'route_id',
          title: this.$t('aice.aiproxy.routing'),
          minWidth: 160,
          slots: {
            default: ({ row }) => {
              if (!row.route_id) return [<span>-</span>]
              const text = row.route_name || row.route_id
              return [
                <side-page-trigger permission="ai_routings_get" name="AiRoutingSidePage" id={row.route_id} vm={this}>
                  {text}
                </side-page-trigger>,
              ]
            },
          },
          formatter: ({ row }) => row.route_name || row.route_id || '-',
        },
        {
          field: 'api_key_id',
          title: this.$t('aice.aiproxy.virtual_key'),
          minWidth: 170,
          slots: {
            default: ({ row }) => {
              if (!row.api_key_id) return [<span>-</span>]
              const text = row.api_key_name || row.api_key_id
              return [
                <side-page-trigger permission="ai_virtual_keys_get" name="AiVirtualKeySidePage" id={row.api_key_id} vm={this}>
                  {text}
                </side-page-trigger>,
              ]
            },
          },
          formatter: ({ row }) => row.api_key_name || row.api_key_id || '-',
        },
        {
          field: 'credential_id',
          title: this.$t('aice.aiproxy.observability.credential'),
          minWidth: 150,
          slots: {
            default: ({ row }) => {
              const name = row.credential_name || ''
              const id = row.credential_id || ''
              const label = name || id || '-'
              if (!name && !id) return [<span>-</span>]
              if (name && id && name !== id) {
                return [<a-tooltip title={id}><span>{label}</span></a-tooltip>]
              }
              return [<span>{label}</span>]
            },
          },
          formatter: ({ row }) => row.credential_name || row.credential_id || '-',
        },
        {
          field: 'attempt_chain',
          title: this.$t('aice.aiproxy.observability.attempt_chain'),
          minWidth: 280,
          slots: {
            default: ({ row }) => {
              const items = this.attemptChainItems(row)
              if (!items.length) return [<span>-</span>]
              return [
                <a-tooltip title={this.attemptChainTooltip(row)}>
                  <span>{items.map(item => item.label).join(' → ')}</span>
                </a-tooltip>,
              ]
            },
          },
          formatter: ({ row }) => {
            const items = this.attemptChainItems(row)
            return items.length ? items.map(item => item.label).join(' → ') : '-'
          },
        },
        {
          field: 'final_target',
          title: this.$t('aice.aiproxy.observability.final_target'),
          minWidth: 220,
          slots: {
            default: ({ row }) => {
              const view = this.finalTargetView(row)
              if (!view.model && !view.provider) return [<span>{view.targetId || '-'}</span>]
              const content = (
                <div class="request-final-target-cell">
                  {view.model ? <div class="request-final-target-model">{view.model}</div> : null}
                  {view.provider ? <div class="request-final-target-provider">{view.provider}</div> : null}
                </div>
              )
              if (view.targetId) {
                return [
                  <a-tooltip title={`${this.$t('aice.aiproxy.observability.target_id')}: ${view.targetId}`}>
                    {content}
                  </a-tooltip>,
                ]
              }
              return [content]
            },
          },
          formatter: ({ row }) => {
            const view = this.finalTargetView(row)
            return [view.model, view.provider].filter(Boolean).join(' / ') || view.targetId || '-'
          },
        },
        {
          field: 'status_error',
          title: `${this.$t('aice.aiproxy.observability.http_status')} / ${this.$t('aice.aiproxy.observability.error_code')}`,
          minWidth: 190,
          slots: {
            default: ({ row }) => {
              const status = Number(row.http_status) || 0
              const errorCode = String(row.error_code || '').trim()
              const errorClass = String(row.error_class || '').trim()
              if (!status && !errorCode && !errorClass) return [<span>-</span>]
              const statusColor = status >= 200 && status < 300 ? 'green' : status >= 400 ? 'red' : 'orange'
              const message = [
                this.lastAttemptErrorMessage(row) || row.error_message || '',
                row.fallback_reason ? this.fallbackReasonLabel(row.fallback_reason) : '',
              ].filter(Boolean).join(' · ')
              const content = (
                <span class="request-status-error-cell">
                  {status ? <a-tag color={statusColor}>{status}</a-tag> : null}
                  {errorCode ? <span class="request-status-error-code">{errorCode}</span> : null}
                  {errorClass ? <a-tag color="red">{this.errorClassLabel(errorClass)}</a-tag> : null}
                </span>
              )
              if (message) {
                return [<a-tooltip title={message}>{content}</a-tooltip>]
              }
              return [content]
            },
          },
          formatter: ({ row }) => {
            const status = row.http_status ? String(row.http_status) : ''
            const errorCode = String(row.error_code || '').trim()
            const errorClass = row.error_class ? this.errorClassLabel(row.error_class) : ''
            return [status, errorCode, errorClass].filter(Boolean).join(' / ') || '-'
          },
        },
        {
          field: 'latency_ms',
          title: this.$t('aice.aiproxy.observability.request_duration'),
          width: 100,
          formatter: ({ row }) => (row.latency_ms == null ? '-' : `${row.latency_ms}ms`),
        },
        {
          field: 'ttft_ms',
          title: this.$t('aice.aiproxy.observability.ttft'),
          width: 120,
          formatter: ({ row }) => formatTtft(row) || '-',
        },
        {
          field: 'output_speed',
          title: this.$t('aice.aiproxy.observability.speed'),
          width: 120,
          slots: {
            default: ({ row }) => {
              const text = this.speedText(row)
              const tooltip = this.speedTooltip(row)
              if (!tooltip) return [<span>{text}</span>]
              return [<a-tooltip title={tooltip}><span>{text}</span></a-tooltip>]
            },
          },
          formatter: ({ row }) => this.speedText(row),
        },
        {
          field: 'cache_hit_rate',
          title: this.$t('aice.aiproxy.observability.cache_hit_rate'),
          width: 130,
          slots: {
            default: ({ row }) => {
              const text = formatCacheHitRate(row) || '-'
              const tooltip = this.cacheHitRateTooltip(row)
              if (!tooltip) return [<span>{text}</span>]
              return [<a-tooltip title={tooltip}><span>{text}</span></a-tooltip>]
            },
          },
          formatter: ({ row }) => formatCacheHitRate(row) || '-',
        },
        {
          field: 'input_tokens',
          title: this.$t('aice.aiproxy.observability.tokens'),
          minWidth: 120,
          slots: {
            default: ({ row }) => {
              const content = `${row.input_tokens || 0}/${row.output_tokens || 0}`
              return [<a-tooltip title={this.tokensTooltip(row)}><span>{content}</span></a-tooltip>]
            },
          },
          formatter: ({ row }) => `${row.input_tokens || 0}/${row.output_tokens || 0}`,
        },
        {
          field: 'trace_id',
          title: this.$t('aice.aiproxy.trace_id'),
          minWidth: 160,
          formatter: ({ row }) => row.trace_id || '-',
        },
        {
          field: 'upstream_request_id',
          title: this.$t('aice.aiproxy.observability.upstream_request_id'),
          minWidth: 180,
          formatter: ({ row }) => row.upstream_request_id || '-',
        },
        {
          field: 'model_id',
          title: this.$t('aice.aiproxy.model'),
          minWidth: 170,
          slots: {
            default: ({ row }) => {
              const label = this.modelRowLabel(row)
              const id = row.model_id || ''
              if (!label && !id) return [<span>-</span>]
              if (id && label !== id) {
                return [<a-tooltip title={id}><span>{label || id}</span></a-tooltip>]
              }
              return [<span>{label || '-'}</span>]
            },
          },
          formatter: ({ row }) => this.modelRowLabel(row) || row.model_id || '-',
        },
        {
          field: 'provider_id',
          title: this.$t('aice.aiproxy.provider'),
          minWidth: 150,
          formatter: ({ row }) => this.providerText(row),
        },
        {
          field: 'has_fallback',
          title: this.$t('aice.aiproxy.observability.fallback'),
          width: 90,
          formatter: ({ row }) => this.formatRequestRecordBoolCell(this.rowHasFallback(row)),
        },
        {
          field: 'is_test',
          title: this.$t('aice.aiproxy.observability.is_test'),
          width: 90,
          formatter: ({ row }) => this.formatRequestRecordBoolCell(row.is_test),
        },
      ],
    }
  },
  computed: {
    usageTimeOpts () {
      return [
        { key: '1h', label: this.$t('monitor.text00001') },
        { key: '6h', label: this.$t('monitor.text00003') },
        { key: '12h', label: this.$t('monitor.text00003_1') },
        { key: '1d', label: this.$t('monitor.text00004') },
        { key: '7d', label: this.$t('monitor.text00005_1') },
        { key: '1M', label: this.$t('monitor.text00005_2') },
      ]
    },
    usageDefaultDateMode () {
      const filters = this.usageTimeFilters || {}
      if (filters.range === 'custom' && moment(filters.start).isValid() && moment(filters.end).isValid()) {
        return 'custom'
      }
      if (this.usageTimeOpts.some(item => item.key === filters.range)) {
        return filters.range
      }
      return '1d'
    },
    usageDateTimeKey () {
      const filters = this.usageTimeFilters || {}
      if (this.usageDefaultDateMode === 'custom') {
        return `custom:${filters.start}:${filters.end}`
      }
      return this.usageDefaultDateMode
    },
    usageDefaultTime () {
      const filters = this.usageTimeFilters || {}
      if (filters.range === 'custom' && filters.start && filters.end) {
        return {
          start: moment(filters.start),
          end: moment(filters.end),
        }
      }
      return { start: null, end: null }
    },
    hasAttemptFilter () {
      return !!(this.params && this.params.attempt_target_id)
    },
    attemptFilterMessage () {
      return this.$t('aice.aiproxy.observability.attempt_filter_hint', [
        this.attemptFilterLabel || (this.params && this.params.attempt_target_id) || '',
      ])
    },
    singleActions () {
      return [
        {
          label: this.$t('aice.aiproxy.observability.request_detail'),
          action: row => this.openDetail(row),
        },
      ]
    },
    exportDataOptions () {
      return {
        downloadType: 'local',
        title: this.$t('aice.aiproxy.request_records'),
        items: this.columns,
      }
    },
  },
  watch: {
    params: {
      deep: true,
      handler () {
        this.attemptFilterLabel = ''
        this.syncListFilterOptions()
        this.refresh()
      },
    },
    timeFilters: {
      deep: true,
      handler (val) {
        if (!val) return
        this.applyExternalTimeFilters(val)
      },
    },
    refreshKey () {
      this.refresh()
    },
  },
  created () {
    this.list.fetchData()
  },
  mounted () {
    this.$nextTick(() => {
      this.usageDateTimeReady = true
    })
  },
  methods: {
    resolveInitialTimeFilters () {
      const base = { range: '1d', start: '', end: '', timezone: '' }
      if (this.timeFilters && typeof this.timeFilters === 'object') {
        return { ...base, ...this.timeFilters }
      }
      return base
    },
    applyExternalTimeFilters (val) {
      this.usageTimeFilters = {
        range: '1d',
        start: '',
        end: '',
        timezone: '',
        ...(val || {}),
      }
      this.ignoreUsageDateTimeEmit = true
      this.$nextTick(() => {
        this.ignoreUsageDateTimeEmit = false
        this.refresh()
      })
    },
    fixedListBaseParams () {
      const fixed = { ...(this.params || {}) }
      return fixed
    },
    getRequestRecordOptionParams () {
      const base = {
        scope: getAiproxyResourceScope('ai_request_records', this),
        limit: 50,
        details: true,
      }
      const timeQuery = mergeAiproxyRequestRecordQueryParams({}, {
        baseParams: {},
        timeFilters: this.usageTimeFilters,
      })
      const fixed = this.fixedListBaseParams()
      return {
        ...base,
        ...fixed,
        ...(timeQuery.since ? { since: timeQuery.since } : {}),
        ...(timeQuery.until ? { until: timeQuery.until } : {}),
      }
    },
    modelRowLabel (row) {
      if (!row) return ''
      return String(row.model_key || row.model_name || '').trim()
    },
    rowHasFallback (row) {
      if (!row) return undefined
      if (row.has_fallback === true || row.has_fallback === false) return row.has_fallback
      const count = Number(row.fallback_count)
      if (Number.isFinite(count) && count > 0) return true
      return undefined
    },
    formatRequestRecordBoolCell (value) {
      if (value === true) return this.$t('aice.aiproxy.observability.bool_yes')
      if (value === false) return this.$t('aice.aiproxy.observability.bool_no')
      return '-'
    },
    syncListFilterOptions () {
      if (!this.list) return
      this.list.filterOptions = buildAiproxyRequestRecordFilterOptions(this, {
        omitKeys: omittedAiproxyRequestRecordFilterKeys(this.params),
      })
    },
    formatUsageTime (time) {
      const m = moment(time)
      if (!m.isValid()) return ''
      return m.utc().format('YYYY-MM-DDTHH:mm:ss[Z]')
    },
    buildRelativeUsageTimeRange (dateMode) {
      const matched = /^(\d+)(h|d|M)$/.exec(dateMode)
      if (!matched) return null
      const amount = parseInt(matched[1], 10)
      const unitMap = { h: 'hours', d: 'days', M: 'months' }
      const end = moment()
      const start = moment().subtract(amount, unitMap[matched[2]])
      return {
        start: start.utc().format('YYYY-MM-DDTHH:mm:ss[Z]'),
        end: end.utc().format('YYYY-MM-DDTHH:mm:ss[Z]'),
      }
    },
    sameUsageTime (left, right) {
      if (!left || !right) return left === right
      const leftMoment = moment(left)
      const rightMoment = moment(right)
      if (leftMoment.isValid() && rightMoment.isValid()) {
        return leftMoment.valueOf() === rightMoment.valueOf()
      }
      return left === right
    },
    applyUsageTimeFilters (patch) {
      const next = { ...this.usageTimeFilters, ...patch }
      const changed = !this.sameUsageTime(next.start, this.usageTimeFilters.start) ||
        !this.sameUsageTime(next.end, this.usageTimeFilters.end) ||
        next.range !== this.usageTimeFilters.range
      this.usageTimeFilters = next
      if (changed) this.refresh()
      return changed
    },
    onUsageDateParamsChange (params = {}) {
      if (!this.usageDateTimeReady || this.ignoreUsageDateTimeEmit) return
      const dateMode = (this.$refs.usageDateTime && this.$refs.usageDateTime.time &&
        this.$refs.usageDateTime.time.dateMode) || this.usageDefaultDateMode
      const relative = this.buildRelativeUsageTimeRange(dateMode)
      if (relative) {
        this.applyUsageTimeFilters({ ...relative, range: dateMode })
        return
      }
      const start = params.start || ''
      const end = params.end || ''
      if (!start || !end || start === 'Invalid date' || end === 'Invalid date') return
      this.applyUsageTimeFilters({ start, end, range: 'custom' })
    },
    onUsageDateRefresh () {
      const dateMode = (this.$refs.usageDateTime && this.$refs.usageDateTime.time &&
        this.$refs.usageDateTime.time.dateMode) || this.usageDefaultDateMode
      const relative = this.buildRelativeUsageTimeRange(dateMode)
      if (relative) {
        const changed = this.applyUsageTimeFilters({ ...relative, range: dateMode })
        if (!changed) this.refresh()
        return
      }
      this.refresh()
    },
    genListFilterParams (params) {
      const query = mergeAiproxyRequestRecordQueryParams(this.list.filter || {}, {
        baseParams: this.fixedListBaseParams(),
        timeFilters: this.usageTimeFilters,
        nameResolvers: {
          apiKeyIdForName: name => this.requestRecordApiKeyNameToId[name],
          credentialIdForName: name => this.requestRecordCredentialNameToId[name],
        },
      })
      return {
        scope: params.scope,
        show_fail_reason: params.show_fail_reason,
        summary_stats: params.summary_stats,
        details: params.details,
        limit: params.limit,
        offset: params.offset,
        ...query,
      }
    },
    finalTargetView (row) {
      const model = String(row?.model_key || row?.model_name || row?.model_id || '').trim()
      let provider = ''
      if (row) {
        const text = this.providerText(row)
        provider = text && text !== '-' ? String(text).trim() : ''
      }
      if (provider && provider === model) provider = ''
      return {
        model,
        provider,
        targetId: String(row?.target_id || '').trim(),
      }
    },
    providerText (row) {
      if (!row) return '-'
      if (row.provider_id === '__unattributed__' || row.provider_key === '__unattributed__') {
        return this.$t('aice.aiproxy.usage.provider_unattributed')
      }
      let name = row.provider_name || row.provider_key || row.provider_id || '-'
      if (row.provider_deleted) {
        name = `${name} (${this.$t('aice.aiproxy.usage.provider_deleted')})`
      }
      return name
    },
    speedText (row) {
      const tps = formatTokensPerSecond(outputTokensPerSecond(row))
      return tps == null ? '-' : `${tps} tok/s`
    },
    speedTooltip (row) {
      const reason = outputSpeedUnavailableReason(row)
      if (reason) {
        return this.$t(`aice.aiproxy.observability.speed_unavailable.${reason}`)
      }
      const gen = requestGenerationMs(row)
      const tps = outputTokensPerSecond(row)
      if (gen == null || tps == null) return ''
      return this.$t('aice.aiproxy.observability.speed_tip', [
        Math.round(gen),
        row.latency_ms,
        row.ttft_ms,
      ])
    },
    cacheHitRateTooltip (row) {
      const info = cacheHitRateBreakdown(row)
      if (!info) return ''
      return this.$t('aice.aiproxy.observability.cache_hit_rate_tip', [
        Math.round(info.cached),
        Math.round(info.cacheable),
        Math.round(info.uncached || 0),
        Math.round(info.cached),
        Math.round(info.cacheWrite || 0),
      ])
    },
    tokensTooltip (row) {
      const cacheRead = row.cached_read_tokens != null ? row.cached_read_tokens : row.cache_read_tokens
      const cacheWrite = row.cache_write_tokens != null ? row.cache_write_tokens : row.cache_creation_tokens
      return this.$t('aice.aiproxy.observability.tokens_tip', [
        row.input_tokens || 0,
        row.output_tokens || 0,
        cacheRead || 0,
        cacheWrite || 0,
        row.reasoning_tokens || 0,
      ])
    },
    errorClassLabel (value) {
      return formatErrorClassLabel(value, this)
    },
    fallbackReasonLabel (value) {
      return formatFallbackReasonLabel(value, this)
    },
    forwardModeLabel (value) {
      return formatForwardModeLabel(value, this)
    },
    forwardAdapterLabel (value) {
      return formatForwardAdapterLabel(value)
    },
    updateTruncated (response) {
      const payload = (response && response.data) || response || {}
      const body = payload.data || payload
      this.truncated = !!(payload.truncated || (body && body.truncated))
    },
    updateAttemptFilterLabel (response) {
      const targetId = this.params && this.params.attempt_target_id
      if (!targetId) {
        this.attemptFilterLabel = ''
        return
      }
      const body = response && response.data
      const rows = Array.isArray(body) ? body : ((body && (body.data || body.ai_request_records)) || [])
      let label = ''
      for (const row of rows) {
        const attempts = parseJsonSafe(row && row.attempts_json)
        if (!Array.isArray(attempts)) continue
        for (const item of attempts) {
          if (!item || item.target_id !== targetId) continue
          const model = item.model_key || item.model_id || ''
          const provider = item.provider_key || item.provider_id || ''
          if (model) {
            label = provider && provider !== model ? `${model} (${provider})` : model
            break
          }
        }
        if (label) break
      }
      this.attemptFilterLabel = label
    },
    attemptChainItems (row) {
      const attempts = parseJsonSafe(row?.attempts_json)
      if (!Array.isArray(attempts)) return []
      return attempts.map(item => {
        const model = item?.model_key || item?.model_id || item?.target_id || '-'
        const outcome = String(item?.outcome || '').toLowerCase()
        const classLabel = item?.error_class ? this.errorClassLabel(item.error_class) : ''
        let status = ''
        if (item?.stage === 'resolve' && outcome === 'skipped') {
          status = this.$t('aice.aiproxy.observability.status_skipped')
        } else if (item?.http_status) {
          status = String(item.http_status)
        } else if (outcome) {
          status = requestStatusLabel(outcome, this)
        }
        const label = `${model}(${[status, classLabel].filter(Boolean).join(' ')})`
        const detail = [label]
        if (item?.error_message) detail.push(item.error_message)
        if (item?.fallback_reason) detail.push(`${this.$t('aice.aiproxy.observability.fallback_reason')}: ${this.fallbackReasonLabel(item.fallback_reason)}`)
        if (item?.next_model_key) detail.push(`${this.$t('aice.aiproxy.observability.fallback_to')}: ${item.next_model_key}`)
        return { label, detail: detail.join(' | ') }
      })
    },
    attemptChainTooltip (row) {
      return this.attemptChainItems(row).map(item => item.detail).join(' ; ')
    },
    lastAttemptErrorMessage (row) {
      const attempts = parseJsonSafe(row?.attempts_json)
      if (Array.isArray(attempts)) {
        for (let i = attempts.length - 1; i >= 0; i--) {
          const item = attempts[i]
          if (item && item.error_message) return item.error_message
        }
      }
      return ''
    },
    refresh () {
      if (this.list) this.list.refresh()
    },
    openDetail (row) {
      this.createDialog('AiProxyRequestRecordDetailDialog', {
        data: row,
      })
    },
  },
}
</script>

<style lang="less" scoped>
.aiproxy-request-record-date-time {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
}
.request-final-target-cell {
  line-height: 18px;
}
.request-final-target-model {
  color: rgba(0, 0, 0, 0.85);
  font-weight: 500;
}
.request-final-target-provider {
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
.request-status-error-cell {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}
.request-status-error-code {
  color: rgba(0, 0, 0, 0.65);
  font-size: 12px;
}
</style>
