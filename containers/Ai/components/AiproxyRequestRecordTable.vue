<template>
  <div>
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
      :show-searchbox="false"
      :show-single-actions="false"
      :group-actions="[]"
      :row-click="openDetail" />
  </div>
</template>

<script>
import ListMixin from '@/mixins/list'
import WindowsMixin from '@/mixins/windows'
import { getTimeTableColumn } from '@/utils/common/tableColumn'
import {
  cacheHitRateBreakdown,
  errorClassLabel as formatErrorClassLabel,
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

export default {
  name: 'AiproxyRequestRecordTable',
  mixins: [WindowsMixin, ListMixin],
  props: {
    id: {
      type: String,
      default: 'AiproxyRequestRecordTable',
    },
    params: {
      type: Object,
      default: () => ({}),
    },
  },
  data () {
    return {
      attemptFilterLabel: '',
      truncated: false,
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'ai_request_records',
        idKey: 'request_id',
        getParams: () => ({
          ...(this.params || {}),
          scope: getAiproxyResourceScope('ai_request_records', this),
          limit: 50,
          details: true,
        }),
        fetchDataCb: response => {
          this.updateAttemptFilterLabel(response)
          this.updateTruncated(response)
        },
      }),
      columns: [
        getTimeTableColumn({
          field: 'started_at',
          title: this.$t('aice.aiproxy.observability.time'),
          minWidth: 150,
          vm: this,
        }),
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
              const color = row.status === 'success' ? 'green' : 'red'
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
              const message = this.lastAttemptErrorMessage(row) || row.error_message || ''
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
          field: 'flags',
          title: this.$t('aice.aiproxy.observability.flags'),
          minWidth: 150,
          slots: {
            default: ({ row }) => {
              const tags = []
              if (row.has_fallback || row.fallback_count > 0) {
                tags.push(<a-tag color="orange">{`${this.$t('aice.aiproxy.observability.fallback')} (${row.fallback_count || 1})`}</a-tag>)
              }
              if (row.attempts_count > 1) {
                tags.push(<a-tag color="blue">{`${this.$t('aice.aiproxy.observability.attempts_count')} ${row.attempts_count}`}</a-tag>)
              }
              if (row.health_skipped_count > 0) {
                tags.push(<a-tag color="volcano">{this.$t('aice.aiproxy.observability.health_skipped')}</a-tag>)
              }
              if (row.decision_requests > 0) {
                tags.push(<a-tag color="purple">{this.$t('aice.aiproxy.observability.decision')}</a-tag>)
              }
              return tags.length ? tags : [<span>-</span>]
            },
          },
        },
      ],
    }
  },
  computed: {
    hasAttemptFilter () {
      return !!(this.params && this.params.attempt_target_id)
    },
    attemptFilterMessage () {
      return this.$t('aice.aiproxy.observability.attempt_filter_hint', [
        this.attemptFilterLabel || (this.params && this.params.attempt_target_id) || '',
      ])
    },
  },
  watch: {
    params: {
      deep: true,
      handler () {
        this.attemptFilterLabel = ''
        this.refresh()
      },
    },
  },
  created () {
    this.list.fetchData()
  },
  methods: {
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
        if (item?.fallback_reason) detail.push(`${this.$t('aice.aiproxy.observability.fallback_reason')}: ${item.fallback_reason}`)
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
