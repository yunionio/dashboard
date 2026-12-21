<template>
  <div>
    <a-alert
      v-if="incomplete"
      type="warning"
      show-icon
      class="m-3"
      :message="$t('aice.aiproxy.provider_incomplete_title')">
      <template slot="description">
        <div>{{ missingHint }}</div>
        <div class="mt-2">
          <a-button
            v-if="needsCredential"
            size="small"
            class="mr-2"
            @click="$emit('go-tab', 'provider-api-keys-list')">
            {{ $t('aice.aiproxy.add_credential') }}
          </a-button>
          <a-button
            v-if="needsModel"
            size="small"
            @click="$emit('go-tab', 'provider-models-list')">
            {{ data.model_count ? $t('aice.aiproxy.manage_models') : $t('aice.aiproxy.add_model') }}
          </a-button>
        </div>
      </template>
    </a-alert>
    <detail :onManager="onManager" :data="data" :base-info="baseInfo" resource="ai_providers" />
  </div>
</template>

<script>
import AiproxyLlmLinkDetailMixin from '@Ai/mixins/aiproxyLlmLinkDetailMixin'
import AiproxyProviderLabel from '@Ai/components/AiproxyProviderLabel'
import { getLlmDeploymentDetailField, getLlmInstanceDetailField } from '@Ai/utils/aiproxyLlmLinkColumns'
import { getEnabledTableColumn, getProjectTableColumn, getTimeTableColumn } from '@/utils/common/tableColumn'
import { formatProviderProtocolsLabel, supportsDualAPIMode } from '@Ai/utils/aiproxyProviderApiMode'
import { isCustomProviderKey } from '@Ai/utils/aiproxyProviderTypes'
import { effectiveProviderBaseURL, formatProviderBaseURLs } from '@Ai/utils/aiproxyProviderDefaults'

export default {
  name: 'AiProviderDetail',
  mixins: [AiproxyLlmLinkDetailMixin],
  props: {
    data: { type: Object, required: true },
    onManager: { type: Function, required: true },
  },
  computed: {
    needsCredential () {
      return !this.data.usable_key_count
    },
    needsModel () {
      return !this.data.enabled_model_count
    },
    incomplete () {
      return this.needsCredential || this.needsModel
    },
    missingHint () {
      const hints = []
      if (!this.data.key_count) {
        hints.push(this.$t('aice.aiproxy.provider_missing.credential'))
      } else if (!this.data.usable_key_count) {
        hints.push(this.$t('aice.aiproxy.provider_missing.usable_credential'))
      }
      if (!this.data.model_count) {
        hints.push(this.$t('aice.aiproxy.provider_missing.model'))
      } else if (!this.data.enabled_model_count) {
        hints.push(this.$t('aice.aiproxy.provider_missing.enabled_model'))
      }
      return hints.join(' ')
    },
    baseInfo () {
      return [
        getEnabledTableColumn(),
        {
          field: 'provider_key',
          title: this.$t('aice.aiproxy.provider_key'),
          slots: {
            default: ({ row }) => [
              this.$createElement(AiproxyProviderLabel, {
                props: {
                  providerKey: row.provider_key,
                  label: isCustomProviderKey(row.provider_key)
                    ? this.$t('aice.aiproxy.provider_type.custom')
                    : row.provider_key,
                  iconSize: 18,
                },
              }),
            ],
          },
          formatter: ({ row }) => {
            if (isCustomProviderKey(row.provider_key)) {
              return this.$t('aice.aiproxy.provider_type.custom')
            }
            return row.provider_key || '-'
          },
        },
        {
          field: 'config.base_url',
          title: this.$t('aice.aiproxy.api_url'),
          formatter: ({ row }) => {
            if (isCustomProviderKey(row.provider_key)) {
              return formatProviderBaseURLs(row.provider_key, row.config || {}) || '-'
            }
            const url = effectiveProviderBaseURL(
              row.provider_key,
              row.config?.api_mode,
              row.config?.base_url,
              row.config,
            )
            return url || '-'
          },
        },
        {
          field: 'config.api_mode',
          title: this.$t('aice.aiproxy.api_mode'),
          formatter: ({ row }) => {
            if (!supportsDualAPIMode(row.provider_key)) return '-'
            return formatProviderProtocolsLabel(this, row.provider_key, row.config || {})
          },
        },
        {
          field: 'model_count',
          title: this.$t('aice.aiproxy.provider_models_summary'),
          formatter: ({ row }) => `${row.enabled_model_count || 0}/${row.model_count || 0}`,
        },
        {
          field: 'usable_key_count',
          title: this.$t('aice.aiproxy.provider_keys_summary'),
          formatter: ({ row }) => `${row.usable_key_count || 0}/${row.key_count || 0}`,
        },
        {
          field: 'config.version',
          title: this.$t('aice.aiproxy.provider_config_version'),
          formatter: ({ row }) => row.config?.version || '-',
        },
        getLlmDeploymentDetailField(this, { deploymentName: this.llmDeploymentName }),
        getLlmInstanceDetailField(this, { instanceName: this.llmInstanceName }),
        getProjectTableColumn(),
        getTimeTableColumn(),
      ]
    },
  },
}
</script>
