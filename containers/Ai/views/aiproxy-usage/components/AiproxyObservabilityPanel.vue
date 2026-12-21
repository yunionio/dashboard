<template>
  <div>
    <template v-if="tab === 'requests'">
      <aiproxy-request-records-panel
        id="AiproxyObservabilityRequestRecords"
        :filters="filters"
        :refresh-key="refreshKey"
        :show-time-toolbar="false" />
    </template>
    <template v-else>
      <aiproxy-observability-filter-bar
        mode="events"
        :value="eventFilters"
        :loading="loading"
        @search="applyEventFilters"
        @reset="resetEventFilters" />
      <aiproxy-health-event-table
        id="AiproxyObservabilityHealthEvents"
        :params="eventParamsApplied" />
    </template>
  </div>
</template>

<script>
import AiproxyHealthEventTable from '@Ai/components/AiproxyHealthEventTable'
import AiproxyRequestRecordsPanel from './AiproxyRequestRecordsPanel'
import AiproxyObservabilityFilterBar from './AiproxyObservabilityFilterBar'
import { resolveUsageTimeRange } from '../constants'

function emptyEventFilters () {
  return {
    scope_type: '',
    scope_id: '',
    event_type: '',
    reason_class: '',
    request_id: '',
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
  name: 'AiproxyObservabilityPanel',
  components: {
    AiproxyRequestRecordsPanel,
    AiproxyHealthEventTable,
    AiproxyObservabilityFilterBar,
  },
  props: {
    tab: {
      type: String,
      default: 'requests',
    },
    loading: {
      type: Boolean,
      default: false,
    },
    filters: {
      type: Object,
      default: () => ({}),
    },
    refreshKey: {
      type: Number,
      default: 0,
    },
  },
  data () {
    return {
      eventFilters: emptyEventFilters(),
      eventParamsApplied: {},
    }
  },
  watch: {
    filters: {
      deep: true,
      handler () {
        this.syncTimeParams()
      },
    },
    refreshKey () {
      this.syncTimeParams()
    },
  },
  created () {
    this.syncTimeParams()
  },
  methods: {
    timeParams () {
      const { start, end } = resolveUsageTimeRange(this.filters || {})
      const params = {}
      if (start) params.since = start
      if (end) params.until = end
      return params
    },
    syncTimeParams () {
      this.eventParamsApplied = this.buildEventParams(this.eventFilters)
    },
    buildEventParams (filters) {
      const params = compactStrings(filters, [
        'scope_type', 'scope_id', 'event_type', 'reason_class', 'request_id',
      ])
      return { ...params, ...this.timeParams() }
    },
    applyEventFilters (filters) {
      this.eventFilters = { ...filters }
      this.eventParamsApplied = this.buildEventParams(filters)
    },
    resetEventFilters () {
      this.eventFilters = emptyEventFilters()
      this.eventParamsApplied = this.buildEventParams(this.eventFilters)
    },
  },
}
</script>
