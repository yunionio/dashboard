import {
  getNameDescriptionTableColumn,
  getEnabledTableColumn,
  getProjectTableColumn,
  getTimeTableColumn,
} from '@/utils/common/tableColumn'
import { getDeploymentCategoriesTableColumn } from '@Ai/views/llm-deployment/utils/columns'
import { effectiveStatusMeta, strategyTypeOf } from '@Ai/utils/aiproxyFormat'
import { formatAiModelBriefLabel } from '@Ai/utils/aiModelNames'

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
        field: 'effective_status',
        title: this.$t('aice.aiproxy.effective_status.title'),
        width: 130,
        slots: {
          default: ({ row }) => {
            const meta = effectiveStatusMeta(row.effective_status)
            if (!meta) return [<span>-</span>]
            const reasons = (row.effective_reasons || []).map(r => this.effectiveReasonLabel(r)).join(', ')
            const tag = <a-tag color={meta.color}>{this.$t(meta.labelKey)}</a-tag>
            if (!reasons) return [tag]
            return [<a-tooltip title={reasons}>{tag}</a-tooltip>]
          },
        },
        formatter: ({ row }) => {
          const meta = effectiveStatusMeta(row.effective_status)
          return meta ? this.$t(meta.labelKey) : (row.effective_status || '-')
        },
      },
      getDeploymentCategoriesTableColumn(),
      { field: 'model_key', title: this.$t('aice.aiproxy.model_key'), minWidth: 140 },
      {
        field: 'strategy',
        title: this.$t('aice.aiproxy.route_strategy'),
        minWidth: 180,
        slots: {
          default: ({ row }) => {
            const type = strategyTypeOf(row)
            if (type === 'decision') {
              const modelId = row.strategy?.model_id || ''
              const label = this.decisionModelLabel(row)
              return [
                <a-tag color="purple">{this.$t('aice.aiproxy.strategy.type.decision')}</a-tag>,
                modelId
                  ? <side-page-trigger permission="ai_models_get" name="AiModelSidePage" id={modelId} vm={this}>
                    {label}
                  </side-page-trigger>
                  : <span class="ml-1">-</span>,
              ]
            }
            return [<a-tag>{this.$t('aice.aiproxy.strategy.type.priority')}</a-tag>]
          },
        },
        formatter: ({ row }) => {
          if (strategyTypeOf(row) === 'decision') {
            return `${this.$t('aice.aiproxy.strategy.type.decision')}: ${this.decisionModelLabel(row)}`
          }
          return this.$t('aice.aiproxy.strategy.type.priority')
        },
      },
      {
        field: 'routing_models',
        title: this.$t('aice.aiproxy.routing_targets'),
        width: 100,
        formatter: ({ row }) => (Array.isArray(row.routing_models) ? row.routing_models.length : '-'),
      },
      getProjectTableColumn(),
      getTimeTableColumn(),
    ]
  },
  methods: {
    decisionModelLabel (row) {
      const id = row.strategy?.model_id
      if (!id) return '-'
      return formatAiModelBriefLabel(this.decisionModelMap?.[id], id)
    },
    effectiveReasonLabel (reason) {
      const key = `aice.aiproxy.effective_reason.${reason}`
      return this.$te(key) ? this.$t(key) : reason
    },
    handleOpenSidepage (row, tab = '') {
      this.sidePageTriggerHandle(this, 'AiRoutingSidePage', {
        id: row.id,
        resource: 'ai_routings',
        getParams: this.getParam,
      }, { list: this.list, tab: tab || undefined })
    },
  },
}
