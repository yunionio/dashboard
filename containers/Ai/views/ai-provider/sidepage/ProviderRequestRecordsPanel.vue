<template>
  <div class="p-3">
    <aiproxy-request-records-panel
      :id="tableId"
      :params="tableParams" />
  </div>
</template>

<script>
import AiproxyRequestRecordsPanel from '@Ai/sections/AiproxyRequestRecordsPanel'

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
  },
}
</script>
