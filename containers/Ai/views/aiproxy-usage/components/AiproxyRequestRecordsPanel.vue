<template>
  <div class="aiproxy-request-records-panel">
    <usage-toolbar
      v-if="showTimeToolbar"
      :filters="timeFilters"
      :loading="loading"
      :time-only="true"
      @update:filters="onTimeFiltersUpdate"
      @refresh="onRefresh" />
    <aiproxy-observability-filter-bar
      mode="requests"
      :value="requestFilters"
      :loading="loading"
      :hidden-fields="hiddenRequestFields"
      :locked-fields="lockedRequestFields"
      :credential-params="credentialParams"
      @search="applyRequestFilters"
      @reset="resetRequestFilters">
      <template slot="extra-filters">
        <slot name="extra-filters" />
      </template>
    </aiproxy-observability-filter-bar>
    <aiproxy-request-record-table :id="id" :params="requestParamsApplied" />
  </div>
</template>

<script>
import AiproxyRequestRecordTable from '@Ai/components/AiproxyRequestRecordTable'
import UsageToolbar from './UsageToolbar'
import AiproxyObservabilityFilterBar from './AiproxyObservabilityFilterBar'
import { buildDefaultFilters, resolveUsageTimeRange } from '../constants'

function emptyRequestFilters () {
  return {
    request_id: '',
    trace_id: '',
    upstream_request_id: '',
    route_id: '',
    api_key_id: '',
    credential_id: '',
    model_id: '',
    provider_id: '',
    status: '',
    error_code: '',
    is_test: '',
    has_fallback: '',
  }
}

function compactStrings (source, keys) {
  const out = {}
  keys.forEach(key => {
    const val = String(source[key] == null ? '' : source[key]).trim()
    if (val) out[key] = val
  })
  return out
}

export default {
  name: 'AiproxyRequestRecordsPanel',
  components: {
    UsageToolbar,
    AiproxyObservabilityFilterBar,
    AiproxyRequestRecordTable,
  },
  inheritAttrs: false,
  props: {
    id: {
      type: String,
      default: 'AiproxyRequestRecordsPanel',
    },
    params: {
      type: Object,
      default: () => ({}),
    },
    filters: {
      type: Object,
      default: () => ({}),
    },
    refreshKey: {
      type: Number,
      default: 0,
    },
    fixedFilterLabels: {
      type: Object,
      default: () => ({}),
    },
    showTimeToolbar: {
      type: Boolean,
      default: true,
    },
    credentialParams: {
      type: Object,
      default: () => ({}),
    },
  },
  data () {
    return {
      loading: false,
      timeFilters: { ...buildDefaultFilters(), ...(this.filters || {}) },
      requestFilters: emptyRequestFilters(),
      requestParamsApplied: {},
    }
  },
  computed: {
    lockedRequestFields () {
      const locked = {}
      const labels = this.fixedFilterLabels || {}
      ;['route_id', 'api_key_id', 'credential_id', 'provider_id', 'target_id', 'attempt_target_id'].forEach(key => {
        if (this.params && this.params[key] && labels[key]) {
          locked[key] = String(labels[key])
        }
      })
      return locked
    },
    hiddenRequestFields () {
      const fields = []
      const locked = this.lockedRequestFields
      if (this.params && this.params.route_id && !locked.route_id) fields.push('route_id')
      if (this.params && this.params.api_key_id && !locked.api_key_id) fields.push('api_key_id')
      if (this.params && this.params.credential_id && !locked.credential_id) fields.push('credential_id')
      if (this.params && this.params.provider_id && !locked.provider_id) fields.push('provider_id')
      return fields
    },
  },
  watch: {
    params: {
      deep: true,
      immediate: true,
      handler () {
        this.syncParams()
      },
    },
    refreshKey () {
      this.syncParams()
    },
    filters: {
      deep: true,
      handler (val) {
        this.timeFilters = { ...buildDefaultFilters(), ...(val || {}) }
        this.syncParams()
      },
    },
  },
  methods: {
    timeParams () {
      const { start, end } = resolveUsageTimeRange(this.timeFilters || {})
      const params = {}
      if (start) params.since = start
      if (end) params.until = end
      return params
    },
    buildRequestParams (filters) {
      const params = compactStrings(filters, [
        'request_id', 'trace_id', 'upstream_request_id', 'route_id', 'api_key_id',
        'credential_id', 'model_id', 'provider_id', 'status', 'error_code',
      ])
      if (filters.is_test === 'true') params.is_test = true
      else if (filters.is_test === 'false') params.is_test = false
      if (filters.has_fallback === 'true') params.has_fallback = true
      else if (filters.has_fallback === 'false') params.has_fallback = false
      return { ...params, ...(this.params || {}), ...this.timeParams() }
    },
    syncParams () {
      this.requestParamsApplied = this.buildRequestParams(this.requestFilters)
    },
    onTimeFiltersUpdate (filters) {
      this.timeFilters = { ...filters }
      this.syncParams()
    },
    onRefresh () {
      this.syncParams()
    },
    applyRequestFilters (filters) {
      this.requestFilters = { ...filters }
      this.syncParams()
    },
    resetRequestFilters () {
      this.requestFilters = emptyRequestFilters()
      this.syncParams()
    },
  },
}
</script>
