import { getAiproxyRowEnabledActions } from '@Ai/utils/aiproxyEnabledActions'
import { Manager } from '@/utils/manager'
import { extractAiproxyError, keyHealthStatus, unwrapAiproxyActionData } from '@Ai/utils/aiproxyFormat'

export default {
  created () {
    this.singleActions = [
      {
        label: this.$t('common.more'),
        actions: obj => [
          {
            label: this.$t('common.edit'),
            permission: 'ai_keys_update',
            action: () => {
              this.createDialog('AiKeyFormDialog', {
                type: 'edit',
                data: [obj],
                ai_provider_id: this.ai_provider_id || this.data?.id,
                onManager: this.onManager,
                refresh: this.refresh,
              })
            },
          },
          {
            label: this.$t('aice.aiproxy.test_connection'),
            permission: 'ai_keys_perform_test_connectivity',
            action: () => {
              this.testAiKeyConnectivity(obj)
            },
          },
          {
            label: this.$t('aice.aiproxy.recover.action'),
            permission: 'ai_keys_perform_recover',
            hidden: ['active', 'disabled'].includes(keyHealthStatus(obj)),
            action: () => {
              this.createDialog('ConfirmDialog', {
                title: this.$t('aice.aiproxy.recover.title'),
                content: this.$t('aice.aiproxy.recover.confirm'),
                onOk: async () => {
                  await this.onManager('performAction', {
                    id: obj.id,
                    managerArgs: {
                      action: 'recover',
                      data: {},
                    },
                  })
                  this.$message.success(this.$t('aice.aiproxy.recover.success'))
                  if (this.refresh) this.refresh()
                },
              })
            },
          },
          ...getAiproxyRowEnabledActions(this, obj, 'ai_keys', this.$t('aice.aiproxy.api_key')),
          {
            label: this.$t('table.action.delete'),
            permission: 'ai_keys_delete',
            action: () => {
              this.createDialog('DeleteResDialog', {
                vm: this,
                data: [obj],
                columns: this.columns,
                title: this.$t('table.action.delete'),
                name: this.$t('aice.aiproxy.api_key'),
                onManager: this.onManager,
              })
            },
            meta: () => this.$getDeleteResult(obj),
          },
        ],
      },
    ]
  },
  methods: {
    async testAiKeyConnectivity (obj) {
      if (!obj?.id) return
      try {
        const res = await new Manager('ai_keys').performAction({
          id: obj.id,
          action: 'test-connectivity',
          data: {},
          timeout: 65000,
        })
        const payload = unwrapAiproxyActionData(res, 'ai_key') || {}
        const count = Array.isArray(payload.models) ? payload.models.length : 0
        const description = payload.models_source === 'catalog'
          ? this.$t('aice.aiproxy.connectivity_models_catalog_found', [count])
          : this.$t('aice.aiproxy.connectivity_models_found', [count])
        this.$notification.success({
          message: this.$t('aice.aiproxy.test_connection_ok'),
          description,
        })
      } catch (e) {
        this.$message.error(extractAiproxyError(e) || this.$t('aice.aiproxy.test_connection_failed'))
      }
    },
  },
}
