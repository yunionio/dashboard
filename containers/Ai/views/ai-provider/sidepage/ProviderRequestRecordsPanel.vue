<template>
  <div class="p-3">
    <aiproxy-request-records-panel
      :id="tableId"
      :params="tableParams"
      :fixed-filter-labels="fixedFilterLabels"
      :credential-params="credentialParams" />
  </div>
</template>

<script>
import AiproxyRequestRecordsPanel from '@Ai/views/aiproxy-usage/components/AiproxyRequestRecordsPanel'

export default {
  name: 'AiProviderRequestRecordsPanel',
  components: { AiproxyRequestRecordsPanel },
  props: {
    id: { type: String, default: 'AiProviderRequestRecordTableForSidePage' },
    data: { type: Object, required: true },
  },
  computed: {
    providerId () {
      return this.data?.id || ''
    },
    tableId () {
      return this.id || 'AiProviderRequestRecordTableForSidePage'
    },
    tableParams () {
      return { provider_id: this.providerId }
    },
    credentialParams () {
      return this.providerId ? { ai_provider_id: this.providerId } : {}
    },
    fixedFilterLabels () {
      if (!this.providerId) return {}
      const label = this.data?.name || this.data?.provider_key || this.providerId
      return { provider_id: label }
    },
  },
}
</script>
