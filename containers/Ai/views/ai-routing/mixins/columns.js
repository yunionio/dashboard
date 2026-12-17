import {
  getNameDescriptionTableColumn,
  getEnabledTableColumn,
  getProjectTableColumn,
  getTimeTableColumn,
} from '@/utils/common/tableColumn'
import { getAiProxyNodeLinkColumn } from '@Ai/utils/aiproxyLlmLinkColumns'
import { getDeploymentCategoriesTableColumn } from '@Ai/views/llm-deployment/utils/columns'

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
      getDeploymentCategoriesTableColumn(),
      { field: 'model_key', title: this.$t('aice.aiproxy.model_key'), minWidth: 140 },
      {
        field: 'router_enabled',
        title: this.$t('aice.aiproxy.router_enabled'),
        width: 100,
        formatter: ({ row }) => row.router_enabled ? this.$t('status.enabled.true') : this.$t('status.enabled.false'),
      },
      {
        field: 'router_backend',
        title: this.$t('aice.aiproxy.router_backend'),
        width: 120,
        formatter: ({ row }) => {
          if (!row.router_enabled) return '-'
          const key = `aice.aiproxy.router_backend.${row.router_backend || 'systemone'}`
          return this.$te(key) ? this.$t(key) : (row.router_backend || '-')
        },
      },
      { field: 'priority', title: this.$t('aice.aiproxy.priority'), width: 90 },
      getAiProxyNodeLinkColumn(this),
      getProjectTableColumn(),
      getTimeTableColumn(),
    ]
  },
  methods: {
    handleOpenSidepage (row) {
      this.sidePageTriggerHandle(this, 'AiRoutingSidePage', {
        id: row.id,
        resource: 'ai_routings',
        getParams: this.getParam,
      }, { list: this.list })
    },
  },
}
