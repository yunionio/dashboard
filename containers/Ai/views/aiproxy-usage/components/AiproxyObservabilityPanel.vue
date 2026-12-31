<template>
  <div>
    <template v-if="tab === 'requests'">
      <aiproxy-request-records-panel
        id="AiproxyObservabilityRequestRecords"
        :time-filters="filters"
        :refresh-key="refreshKey" />
    </template>
    <template v-else>
      <aiproxy-health-event-table
        id="AiproxyObservabilityHealthEvents"
        :time-filters="filters"
        :refresh-key="refreshKey" />
    </template>
  </div>
</template>

<script>
import AiproxyHealthEventTable from '@Ai/components/AiproxyHealthEventTable'
import AiproxyRequestRecordsPanel from '@Ai/sections/AiproxyRequestRecordsPanel'

export default {
  name: 'AiproxyObservabilityPanel',
  components: {
    AiproxyRequestRecordsPanel,
    AiproxyHealthEventTable,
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
}
</script>
