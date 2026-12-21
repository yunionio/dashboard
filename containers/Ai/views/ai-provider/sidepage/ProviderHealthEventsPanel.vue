<template>
  <div class="p-3">
    <a-form-model layout="inline" class="mb-2">
      <a-form-model-item :label="$t('aice.aiproxy.credential')">
        <base-select
          v-model="credentialId"
          resource="ai_keys"
          :params="keySelectParams"
          filterable
          version="v2"
          allow-clear
          style="width: 240px" />
      </a-form-model-item>
    </a-form-model>
    <aiproxy-health-event-table :id="tableId" :params="tableParams" />
  </div>
</template>

<script>
import AiproxyHealthEventTable from '@Ai/components/AiproxyHealthEventTable'
import { getAiproxyResourceScope } from '@Ai/constants/aiproxyResources'

export default {
  name: 'AiProviderHealthEventsPanel',
  components: { AiproxyHealthEventTable },
  props: {
    id: { type: String, default: 'AiProviderHealthEventTableForSidePage' },
    data: { type: Object, required: true },
  },
  data () {
    return {
      credentialId: '',
    }
  },
  computed: {
    providerId () {
      return this.data?.id || ''
    },
    tableId () {
      return this.id || 'AiProviderHealthEventTableForSidePage'
    },
    keySelectParams () {
      return {
        ai_provider_id: this.providerId,
        details: true,
        limit: 100,
        scope: getAiproxyResourceScope('ai_keys', this),
      }
    },
    tableParams () {
      const params = { provider_id: this.providerId }
      if (this.credentialId) {
        params.scope_type = 'key'
        params.scope_id = this.credentialId
      }
      return params
    },
  },
}
</script>
