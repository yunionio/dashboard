import { getLlmCacheSteadyStatus } from '../utils/steadyStatus'

export default {
  created () {
    this.singleActions = [
      {
        label: this.$t('common.text00043'),
        action: obj => {
          this.onManager('performAction', {
            id: obj.id,
            steadyStatus: getLlmCacheSteadyStatus(),
            managerArgs: {
              action: 'syncstatus',
              data: {},
            },
          })
        },
      },
      {
        label: this.$t('aice.llm_cache_service.rebuild'),
        action: obj => {
          this.createDialog('ConfirmDialog', {
            title: this.$t('aice.llm_cache_service.rebuild'),
            content: this.$t('aice.llm_cache_service.rebuild_confirm'),
            onOk: () => {
              this.onManager('performAction', {
                id: obj.id,
                managerArgs: {
                  action: 'rebuild',
                  data: {},
                },
              })
            },
          })
        },
      },
      {
        label: this.$t('table.action.delete'),
        action: obj => {
          this.createDialog('DeleteResDialog', {
            vm: this,
            data: [obj],
            columns: this.columns,
            title: this.$t('table.action.delete'),
            name: this.$t('aice.llm_cache_service'),
            onManager: this.onManager,
          })
        },
      },
    ]
  },
}
