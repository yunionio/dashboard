<template>
  <div class="p-3">
    <aiproxy-health-event-table :id="tableId" :params="tableParams" />
  </div>
</template>

<script>
import AiproxyHealthEventTable from '@Ai/components/AiproxyHealthEventTable'

export default {
  name: 'AiProviderHealthEventsPanel',
  components: { AiproxyHealthEventTable },
  props: {
    id: { type: String, default: 'AiProviderHealthEventTableForSidePage' },
    data: { type: Object, required: true },
  },
  computed: {
    providerId () {
      return this.data?.id || ''
    },
    tableId () {
      return this.id || 'AiProviderHealthEventTableForSidePage'
    },
    tableParams () {
      return { provider_id: this.providerId }
    },
  },
}
</script>
