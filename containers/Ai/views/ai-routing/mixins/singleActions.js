import { getAiproxyRowEnabledActions } from '@Ai/utils/aiproxyEnabledActions'
import { strategyTypeOf } from '@Ai/utils/aiproxyFormat'

function needsStrategyRecover (obj) {
  if (!obj || strategyTypeOf(obj) !== 'decision') return false
  const cooldownActive = obj.strategy_cooldown_until && new Date(obj.strategy_cooldown_until).getTime() > Date.now()
  return !!((obj.strategy_consecutive_failures || 0) > 0 || cooldownActive)
}

export default {
  created () {
    this.singleActions = [
      {
        label: this.$t('common.more'),
        actions: obj => [
          {
            label: this.$t('aice.aiproxy.recover_strategy.action'),
            permission: 'ai_routings_perform_recover_strategy',
            hidden: !needsStrategyRecover(obj),
            action: () => {
              this.createDialog('ConfirmDialog', {
                title: this.$t('aice.aiproxy.recover_strategy.title'),
                content: this.$t('aice.aiproxy.recover_strategy.confirm'),
                onOk: async () => {
                  await this.onManager('performAction', {
                    id: obj.id,
                    managerArgs: {
                      action: 'recover-strategy',
                      data: {},
                    },
                  })
                  this.$message.success(this.$t('aice.aiproxy.recover_strategy.success'))
                  if (this.refresh) this.refresh()
                },
              })
            },
          },
          ...getAiproxyRowEnabledActions(this, obj, 'ai_routings', this.$t('aice.aiproxy.routing')),
          {
            label: this.$t('table.action.delete'),
            permission: 'ai_routings_delete',
            action: () => {
              this.createDialog('DeleteResDialog', {
                vm: this,
                data: [obj],
                columns: this.columns,
                title: this.$t('table.action.delete'),
                name: this.$t('aice.aiproxy.routing'),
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
