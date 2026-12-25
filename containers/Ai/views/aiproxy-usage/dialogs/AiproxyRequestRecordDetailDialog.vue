<template>
  <base-dialog :width="920" @cancel="cancelDialog">
    <div slot="header">{{ $t('aice.aiproxy.observability.request_detail') }}</div>
    <div slot="body">
      <a-spin :spinning="loading">
        <a-divider orientation="left">{{ $t('aice.aiproxy.observability.request_summary') }}</a-divider>
        <a-descriptions :column="2" size="small" bordered>
          <a-descriptions-item :label="$t('aice.aiproxy.request_id')" :span="2">
            <copy v-if="row.request_id" :message="row.request_id" class="mr-1" />
            <span>{{ row.request_id || '-' }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.trace_id')">
            <copy v-if="row.trace_id" :message="row.trace_id" class="mr-1" />
            <span>{{ row.trace_id || '-' }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.time')">
            {{ formatTime(row.started_at) }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.routing')">
            {{ row.route_name || row.route_id || '-' }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.virtual_key')">
            {{ row.api_key_name || row.api_key_id || '-' }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.model')">
            {{ row.model_key || row.model_id || '-' }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.provider')">
            {{ providerText(row) }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.initial_selected_target')">
            {{ initialSelectedModel }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.final_target')">
            {{ finalTargetLabel }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.target_id')">
            <copy v-if="row.target_id" :message="row.target_id" class="mr-1" />
            <span>{{ row.target_id || '-' }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.project')">
            {{ row.project_name || row.project_id || '-' }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.credential')">
            {{ row.credential_name || row.credential_id || '-' }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.request_method')">
            {{ requestMethod }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.request_path')">
            {{ requestPath }}<span v-if="row.protocol"> ({{ row.protocol }})</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.stream')">
            {{ row.stream ? $t('status.enabled.true') : $t('status.enabled.false') }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.forward_mode')">
            <a-tag v-if="row.forward_mode" :color="row.forward_mode === 'direct' ? 'green' : 'orange'">
              {{ forwardModeLabel(row.forward_mode) }}
            </a-tag>
            <span v-else>-</span>
          </a-descriptions-item>
          <a-descriptions-item
            v-if="row.forward_mode === 'translated'"
            :label="$t('aice.aiproxy.observability.forward_adapter')">
            {{ forwardAdapterLabel(row.forward_adapter) }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.status')">
            <a-tag :color="row.status === 'success' ? 'green' : 'red'">{{ requestStatusLabel(row.status) }}</a-tag>
            <a-tag v-if="row.is_test" color="blue">{{ $t('aice.aiproxy.observability.is_test') }}</a-tag>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.error_code')">
            {{ row.error_code || '-' }}
            <span v-if="row.error_class"> · {{ errorClassLabel(row.error_class) }}</span>
            <span v-if="row.http_status"> / HTTP {{ row.http_status }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.tokens')">
            {{ row.input_tokens || 0 }} / {{ row.output_tokens || 0 }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.flags')">
            {{ flagsText }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.attempts_count')">
            {{ row.attempts_count || 0 }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.skipped_targets_count')">
            {{ skippedAttemptCount }}
          </a-descriptions-item>
        </a-descriptions>

        <a-divider orientation="left">{{ $t('aice.aiproxy.observability.performance') }}</a-divider>
        <a-descriptions :column="2" size="small" bordered>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.speed')">
            {{ speedText }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.ttft')">
            {{ ttftText }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.request_duration')">
            {{ latencyText }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.generation_time')">
            {{ generationTimeText }}
          </a-descriptions-item>
          <a-descriptions-item :label="$t('aice.aiproxy.observability.cache_hit_rate')" :span="2">
            <span v-if="cacheRateTooltip" :title="cacheRateTooltip">{{ cacheRateText }}</span>
            <span v-else>{{ cacheRateText }}</span>
          </a-descriptions-item>
        </a-descriptions>

        <template v-if="hasUsageDetail">
          <a-divider orientation="left">{{ $t('aice.aiproxy.observability.ledger_detail') }}</a-divider>
          <a-descriptions :column="2" size="small" bordered>
            <a-descriptions-item :label="$t('aice.aiproxy.observability.uncached_input')">
              {{ row.uncached_input_tokens || 0 }}
            </a-descriptions-item>
            <a-descriptions-item :label="$t('aice.aiproxy.observability.cached_read')">
              {{ row.cached_read_tokens || row.cache_read_tokens || 0 }}
            </a-descriptions-item>
            <a-descriptions-item :label="$t('aice.aiproxy.observability.cache_write')">
              {{ row.cache_write_tokens || row.cache_creation_tokens || 0 }}
            </a-descriptions-item>
            <a-descriptions-item :label="$t('aice.aiproxy.observability.reasoning_tokens')">
              {{ row.reasoning_tokens || 0 }}
            </a-descriptions-item>
            <a-descriptions-item :label="$t('aice.aiproxy.observability.usage_source')">
              {{ usageSourceLabel(row.usage_source) }}
            </a-descriptions-item>
          </a-descriptions>
        </template>

        <a-divider orientation="left">{{ $t('aice.aiproxy.observability.attempts') }}</a-divider>
        <div v-if="attempts.length" class="attempt-list">
          <div v-for="(item, idx) in attempts" :key="idx" class="attempt-item">
            <div class="d-flex align-items-center flex-wrap mb-1">
              <a-tag :color="attemptOutcomeColor(item)">{{ attemptOutcomeLabel(item) }}</a-tag>
              <span class="mr-3">{{ $t('aice.aiproxy.observability.seq', [item.seq || idx + 1]) }}</span>
              <span v-if="item.stage" class="mr-3 text-color-help">
                {{ $t('aice.aiproxy.observability.stage') }}: {{ attemptStageLabel(item.stage) }}
              </span>
              <span v-if="attemptTarget(item)" class="mr-3">
                {{ $t('aice.aiproxy.observability.attempt_target') }}: {{ attemptTarget(item) }}
              </span>
            </div>
            <div class="attempt-fields">
              <span class="mr-3"><span class="text-color-help">{{ $t('aice.aiproxy.model') }}:</span> {{ item.model_key || item.model_id || '-' }}</span>
              <span class="mr-3"><span class="text-color-help">{{ $t('aice.aiproxy.provider') }}:</span> {{ item.provider_key || item.provider_id || '-' }}</span>
              <span class="mr-3"><span class="text-color-help">{{ $t('aice.aiproxy.observability.credential') }}:</span> {{ item.credential_name || item.credential_id || '-' }}</span>
              <span v-if="item.http_status" class="mr-3">HTTP {{ item.http_status }}</span>
              <span class="mr-3"><span class="text-color-help">{{ $t('aice.aiproxy.observability.error_code') }}:</span> {{ item.error_code || '-' }}</span>
              <span v-if="item.error_class" class="mr-3"><span class="text-color-help">{{ $t('aice.aiproxy.observability.error_class_label') }}:</span> {{ errorClassLabel(item.error_class) }}</span>
              <span class="mr-3"><span class="text-color-help">{{ $t('aice.aiproxy.observability.latency') }}:</span> {{ item.latency_ms == null ? '-' : `${item.latency_ms}ms` }}</span>
              <span v-if="item.outcome !== 'skipped'" class="mr-3"><span class="text-color-help">{{ $t('aice.aiproxy.observability.tokens') }}:</span> {{ item.input_tokens || 0 }} / {{ item.output_tokens || 0 }}</span>
            </div>
            <div v-if="item.error_message" class="attempt-error-message">
              <span class="text-color-help">{{ $t('aice.aiproxy.observability.error_message') }}:</span> {{ item.error_message }}
            </div>
            <div v-if="item.fallback_reason || fallbackTarget(item)" class="attempt-fallback-line">
              <span v-if="item.fallback_reason"><span class="text-color-help">{{ $t('aice.aiproxy.observability.fallback_reason') }}:</span> {{ item.fallback_reason }}</span>
              <span v-if="fallbackTarget(item)" class="ml-2"><span class="text-color-help">{{ $t('aice.aiproxy.observability.fallback_to') }}:</span> {{ fallbackTarget(item) }}</span>
            </div>
          </div>
        </div>
        <div v-else class="text-color-help">{{ $t('common.notData') }}</div>

        <template v-if="hasDecisionInfo">
          <a-divider orientation="left">{{ $t('aice.aiproxy.observability.decision_detail') }}</a-divider>
          <a-descriptions :column="2" size="small" bordered>
            <a-descriptions-item :label="$t('aice.aiproxy.preview.decision_model')">
              {{ decisionModelValue }}
            </a-descriptions-item>
            <a-descriptions-item :label="$t('aice.aiproxy.observability.decision_candidates')">
              {{ decisionCandidates }}
            </a-descriptions-item>
            <a-descriptions-item :label="$t('aice.aiproxy.observability.decision_selected_target')">
              {{ decisionSelectedTarget }}
            </a-descriptions-item>
            <a-descriptions-item :label="$t('aice.aiproxy.observability.decision_confidence')">
              {{ decisionConfidence }}
            </a-descriptions-item>
            <a-descriptions-item :label="$t('aice.aiproxy.observability.decision_outcome')">
              {{ decisionOutcome }}
            </a-descriptions-item>
            <a-descriptions-item :label="$t('aice.aiproxy.observability.decision_fallback_action')">
              {{ decisionFallbackAction }}
            </a-descriptions-item>
            <a-descriptions-item :label="$t('aice.aiproxy.preview.decision_reason')" :span="2">
              {{ decisionReason }}
            </a-descriptions-item>
          </a-descriptions>
        </template>

        <a-collapse v-if="hasRawData" class="mt-3">
          <a-collapse-panel key="raw" :header="$t('aice.aiproxy.observability.raw_data')">
            <div v-if="decisionRawText" class="mb-2">
              <div class="text-color-help mb-1">{{ $t('aice.aiproxy.observability.raw_decision') }}</div>
              <pre class="json-preview">{{ decisionRawText }}</pre>
            </div>
            <div v-if="attemptsRawText">
              <div class="text-color-help mb-1">{{ $t('aice.aiproxy.observability.raw_attempts') }}</div>
              <pre class="json-preview">{{ attemptsRawText }}</pre>
            </div>
          </a-collapse-panel>
        </a-collapse>
      </a-spin>
    </div>
    <div slot="footer">
      <a-button @click="cancelDialog">{{ $t('aice.aiproxy.dialog_close') }}</a-button>
    </div>
  </base-dialog>
</template>

<script>
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import {
  attemptStageLabel as formatAttemptStageLabel,
  attemptTargetLabel,
  cacheHitRateBreakdown,
  decisionOutcomeLabel as formatDecisionOutcomeLabel,
  errorClassLabel as formatErrorClassLabel,
  formatCacheHitRate,
  formatOutputTokensPerSecond,
  formatTtft,
  forwardAdapterLabel as formatForwardAdapterLabel,
  forwardModeLabel as formatForwardModeLabel,
  outputSpeedUnavailableReason,
  parseJsonSafe,
  requestFallbackTargetLabel,
  requestGenerationMs,
  requestMethodLabel,
  requestPathLabel,
  requestStatusLabel as formatRequestStatusLabel,
  requestTargetLabel,
  usageSourceLabel as formatUsageSourceLabel,
} from '@Ai/utils/aiproxyFormat'

export default {
  name: 'AiProxyRequestRecordDetailDialog',
  mixins: [DialogMixin, WindowsMixin],
  data () {
    return {
      loading: false,
    }
  },
  computed: {
    row () {
      return (this.params && this.params.data) || {}
    },
    hasUsageDetail () {
      return this.row.usage_source != null ||
        this.row.uncached_input_tokens != null ||
        this.row.cached_read_tokens != null ||
        this.row.cache_read_tokens != null
    },
    attempts () {
      const parsed = parseJsonSafe(this.row.attempts_json)
      return Array.isArray(parsed) ? parsed : []
    },
    attemptsRawText () {
      return this.prettyJson(this.row.attempts_json)
    },
    decision () {
      const parsed = parseJsonSafe(this.row.decision_json)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
    },
    decisionRawText () {
      return this.prettyJson(this.row.decision_json)
    },
    hasDecisionInfo () {
      return !!this.decision || this.row.decision_requests > 0 || !!this.row.decision_outcome
    },
    hasRawData () {
      return !!this.decisionRawText || !!this.attemptsRawText
    },
    decisionModelValue () {
      return this.decision?.model || this.decision?.decision_model || '-'
    },
    decisionCandidates () {
      const candidates = this.decision?.candidates
      if (Array.isArray(candidates)) return candidates.length
      if (candidates != null && candidates !== '') return String(candidates)
      return '-'
    },
    initialSelectedModel () {
      return this.decision?.selected_model || this.decision?.selected || this.row.routing_selected_model || '-'
    },
    finalTargetLabel () {
      return requestTargetLabel(this.row)
    },
    requestMethod () {
      return requestMethodLabel(this.row)
    },
    requestPath () {
      return requestPathLabel(this.row)
    },
    skippedAttemptCount () {
      return this.attempts.filter(item => this.attemptOutcome(item) === 'skipped').length
    },
    decisionSelectedTarget () {
      return this.decision?.selected_model || this.decision?.selected || this.row.routing_selected_model || '-'
    },
    decisionConfidence () {
      const confidence = this.decision?.confidence
      if (confidence == null || confidence === '') return '-'
      const num = Number(confidence)
      if (!Number.isFinite(num)) return String(confidence)
      return `${Math.round(num * 10000) / 100}%`
    },
    decisionOutcome () {
      if (this.row.decision_outcome) return formatDecisionOutcomeLabel(this.row.decision_outcome, this)
      if (!this.decision) return '-'
      return formatDecisionOutcomeLabel(this.decision.error ? 'error' : 'success', this)
    },
    decisionReason () {
      return this.decision?.reason || this.decision?.error || '-'
    },
    decisionFallbackAction () {
      const fallback = this.decision?.fallback_action || this.decision?.fallback || this.decision?.fallback_reason
      if (fallback) return fallback
      const reasons = this.attempts.map(item => item.fallback_reason).filter(Boolean)
      if (reasons.length) return reasons[reasons.length - 1]
      const method = this.decision?.method
      if (method && !['success', 'priority'].includes(method)) return method
      if (this.row.has_fallback || this.row.fallback_count > 0) {
        return this.$t('aice.aiproxy.observability.fallback')
      }
      return '-'
    },
    flagsText () {
      const parts = []
      if (this.row.has_fallback || this.row.fallback_count > 0) parts.push(this.$t('aice.aiproxy.observability.fallback'))
      if (this.row.health_skipped_count > 0) parts.push(this.$t('aice.aiproxy.observability.health_skipped'))
      if (this.row.decision_requests > 0) parts.push(this.$t('aice.aiproxy.observability.decision'))
      return parts.length ? parts.join(', ') : '-'
    },
    speedText () {
      const speed = formatOutputTokensPerSecond(this.row || {})
      if (speed) return speed
      const reason = outputSpeedUnavailableReason(this.row || {})
      if (!reason) return '-'
      const key = `aice.aiproxy.observability.speed_unavailable.${reason}`
      return this.$te(key) ? this.$t(key) : reason
    },
    ttftText () {
      return formatTtft(this.row || {}) || '-'
    },
    latencyText () {
      const latency = this.row && this.row.latency_ms
      return latency == null ? '-' : `${latency}ms`
    },
    generationTimeText () {
      const generation = requestGenerationMs(this.row || {})
      return generation == null ? '-' : `${Math.round(generation)}ms`
    },
    cacheRateText () {
      return formatCacheHitRate(this.row || {}) || '-'
    },
    cacheRateTooltip () {
      const info = cacheHitRateBreakdown(this.row || {})
      if (!info) return ''
      return this.$t('aice.aiproxy.observability.cache_hit_rate_tip', [
        Math.round(info.cached),
        Math.round(info.cacheable),
        Math.round(info.uncached || 0),
        Math.round(info.cached),
        Math.round(info.cacheWrite || 0),
      ])
    },
  },
  methods: {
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
    requestStatusLabel (value) {
      return formatRequestStatusLabel(value, this)
    },
    attemptStageLabel (value) {
      return formatAttemptStageLabel(value, this)
    },
    usageSourceLabel (value) {
      return formatUsageSourceLabel(value, this)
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
    formatTime (value) {
      return value ? this.$moment(value).format('YYYY-MM-DD HH:mm:ss') : '-'
    },
    prettyJson (value) {
      if (value == null || value === '') return ''
      const parsed = parseJsonSafe(value)
      if (parsed == null) return typeof value === 'string' ? value : JSON.stringify(value, null, 2)
      return typeof parsed === 'string' ? parsed : JSON.stringify(parsed, null, 2)
    },
    attemptOutcome (item) {
      if (item && item.outcome) return String(item.outcome).toLowerCase()
      return item && (item.error_code || item.error_class || item.http_status >= 400) ? 'failure' : 'success'
    },
    attemptOutcomeLabel (item) {
      return this.requestStatusLabel(this.attemptOutcome(item))
    },
    attemptOutcomeColor (item) {
      const outcome = this.attemptOutcome(item)
      if (outcome === 'success') return 'green'
      if (outcome === 'skipped') return 'orange'
      return 'red'
    },
    attemptTarget (item) {
      return attemptTargetLabel(item)
    },
    fallbackTarget (item) {
      return requestFallbackTargetLabel(item)
    },
  },
}
</script>

<style lang="less" scoped>
.attempt-list {
  max-height: 240px;
  overflow-y: auto;
}
.attempt-item {
  padding: 6px 0;
  border-bottom: 1px solid #f0f0f0;
  font-size: 12px;
}
.attempt-fields {
  line-height: 1.8;
  word-break: break-word;
}
.attempt-error-message {
  margin-top: 2px;
  color: #cf1322;
  line-height: 1.6;
  word-break: break-word;
}
.attempt-fallback-line {
  margin-top: 2px;
  line-height: 1.6;
  word-break: break-word;
}
.json-preview {
  max-height: 240px;
  overflow: auto;
  padding: 8px;
  background: #f5f5f5;
  border-radius: 4px;
  font-size: 12px;
  margin-bottom: 0;
}
</style>
