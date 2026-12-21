import {
  getNameDescriptionTableColumn,
  getEnabledTableColumn,
  getProjectTableColumn,
  getTimeTableColumn,
} from '@/utils/common/tableColumn'
import AiproxyProviderLabel from '@Ai/components/AiproxyProviderLabel'
import { effectiveProviderBaseURL } from '@Ai/utils/aiproxyProviderDefaults'

export default {
  created () {
    this.columns = [
      getNameDescriptionTableColumn({
        onManager: this.onManager,
        hideField: true,
        slotCallback: row => (
          <side-page-trigger onTrigger={() => this.handleOpenSidepage(row)}>{row.name}</side-page-trigger>
        ),
      }),
      getEnabledTableColumn(),
      {
        field: 'provider_key',
        title: this.$t('aice.aiproxy.provider_key'),
        minWidth: 160,
        slots: {
          default: ({ row }) => [
            this.$createElement(AiproxyProviderLabel, {
              props: {
                providerKey: row.provider_key,
                label: row.provider_key,
                iconSize: 18,
              },
            }),
          ],
        },
        formatter: ({ row }) => row.provider_key || '-',
      },
      {
        field: 'config.base_url',
        title: this.$t('aice.aiproxy.api_url'),
        minWidth: 180,
        formatter: ({ row }) => {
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
        field: 'model_count',
        title: this.$t('aice.aiproxy.provider_models_summary'),
        minWidth: 140,
        formatter: ({ row }) => `${row.enabled_model_count || 0}/${row.model_count || 0}`,
      },
      {
        field: 'usable_key_count',
        title: this.$t('aice.aiproxy.provider_keys_summary'),
        minWidth: 140,
        formatter: ({ row }) => `${row.usable_key_count || 0}/${row.key_count || 0}`,
      },
      {
        field: 'incomplete',
        title: this.$t('aice.aiproxy.provider_status'),
        minWidth: 120,
        slots: {
          default: ({ row }) => {
            const incomplete = !!row.incomplete
            const color = incomplete ? 'orange' : 'green'
            const label = incomplete
              ? this.$t('aice.aiproxy.provider_status.incomplete')
              : this.$t('aice.aiproxy.provider_status.complete')
            return [this.$createElement('a-tag', { props: { color } }, [label])]
          },
        },
        formatter: ({ row }) => (row.incomplete
          ? this.$t('aice.aiproxy.provider_status.incomplete')
          : this.$t('aice.aiproxy.provider_status.complete')),
      },
      getProjectTableColumn(),
      getTimeTableColumn(),
    ]
  },
  methods: {
    handleOpenSidepage (row) {
      this.sidePageTriggerHandle(this, 'AiProviderSidePage', {
        id: row.id,
        resource: 'ai_providers',
        getParams: this.getParam,
      }, { list: this.list })
    },
  },
}
