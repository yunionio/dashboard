<template>
  <detail :onManager="onManager" :data="data" :base-info="baseInfo" resource="ai_routings" />
</template>

<script>
import AiproxyProxyNodeLinkDetailMixin from '@Ai/mixins/aiproxyProxyNodeLinkDetailMixin'
import { getAiProxyNodeDetailField } from '@Ai/utils/aiproxyLlmLinkColumns'
import { getDeploymentCategoriesTableColumn } from '@Ai/views/llm-deployment/utils/columns'
import { getEnabledTableColumn, getProjectTableColumn, getTimeTableColumn } from '@/utils/common/tableColumn'

export default {
  name: 'AiRoutingDetail',
  mixins: [AiproxyProxyNodeLinkDetailMixin],
  props: {
    data: { type: Object, required: true },
    onManager: { type: Function, required: true },
  },
  computed: {
    baseInfo () {
      const rows = [
        getEnabledTableColumn(),
        getDeploymentCategoriesTableColumn(),
        { field: 'model_key', title: this.$t('aice.aiproxy.model_key') },
        { field: 'priority', title: this.$t('aice.aiproxy.priority') },
        getAiProxyNodeDetailField(this),
        {
          field: 'router_enabled',
          title: this.$t('aice.aiproxy.router_enabled'),
          formatter: ({ row }) => row.router_enabled ? this.$t('status.enabled.true') : this.$t('status.enabled.false'),
        },
      ]
      if (this.data.router_enabled) {
        rows.push(
          {
            field: 'router_backend',
            title: this.$t('aice.aiproxy.router_backend'),
            formatter: ({ row }) => this.backendLabel(row.router_backend),
          },
          {
            field: 'router_preference',
            title: this.$t('aice.aiproxy.router_preference'),
            formatter: ({ row }) => this.preferenceLabel(row.router_preference),
          },
          {
            field: 'router_ai_provider_id',
            title: this.$t('aice.aiproxy.router_ai_provider_id'),
          },
          {
            field: 'router_ai_model_id',
            title: this.$t('aice.aiproxy.router_ai_model_id'),
          },
          {
            field: 'router_url',
            title: this.$t('aice.aiproxy.router_url'),
          },
          {
            field: 'router_fallback_policy',
            title: this.$t('aice.aiproxy.router_fallback_policy'),
            formatter: ({ row }) => this.fallbackLabel(row.router_fallback_policy),
          },
          {
            field: 'router_on_unmatched',
            title: this.$t('aice.aiproxy.router_on_unmatched'),
            formatter: ({ row }) => row.router_on_unmatched ? this.$t('status.enabled.true') : this.$t('status.enabled.false'),
          },
        )
      }
      rows.push(
        getProjectTableColumn(),
        getTimeTableColumn(),
      )
      return rows
    },
  },
  methods: {
    backendLabel (backend) {
      const key = `aice.aiproxy.router_backend.${backend || 'systemone'}`
      return this.$te(key) ? this.$t(key) : (backend || '-')
    },
    fallbackLabel (policy) {
      const key = `aice.aiproxy.router_fallback_policy.${policy || 'priority'}`
      return this.$te(key) ? this.$t(key) : (policy || '-')
    },
    preferenceLabel (pref) {
      const key = `aice.aiproxy.router_preference.${pref || 'balanced'}`
      return this.$te(key) ? this.$t(key) : (pref || '-')
    },
  },
}
</script>
