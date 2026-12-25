import { getAiproxyRowEnabledActions } from '@Ai/utils/aiproxyEnabledActions'

export default {
  created () {
    this.singleActions = [
      {
        label: this.$t('common.more'),
        actions: obj => [
          {
            label: this.$t('common.edit'),
            permission: 'ai_models_update',
            action: () => {
              this.createDialog('AiModelFormDialog', {
                data: [obj],
                onManager: this.onManager,
                refresh: this.refresh,
              })
            },
          },
          {
            label: this.$t('aice.aiproxy.create_route_for_model'),
            permission: 'ai_routings_create',
            action: () => {
              this.$router.push({ name: 'AiRoutingCreate', query: { model_ids: obj.id } })
            },
          },
          ...getAiproxyRowEnabledActions(this, obj, 'ai_models', this.$t('aice.aiproxy.model')),
          {
            label: this.$t('table.action.delete'),
            permission: 'ai_models_delete',
            action: () => {
              this.createDialog('DeleteResDialog', {
                vm: this,
                data: [obj],
                columns: this.columns,
                title: this.$t('table.action.delete'),
                name: this.$t('aice.aiproxy.model'),
                onManager: this.onManager,
              })
            },
            meta: () => this.$getDeleteResult(obj),
          },
        ],
      },
    ]
  },
}
