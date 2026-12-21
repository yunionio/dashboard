import { getAiproxyRowEnabledActions } from '@Ai/utils/aiproxyEnabledActions'

export default {
  created () {
    this.singleActions = [
      {
        label: this.$t('common.more'),
        actions: obj => [
          {
            label: this.$t('common.edit'),
            permission: 'ai_virtual_keys_update',
            action: () => {
              this.createDialog('AiVirtualKeyFormDialog', {
                type: 'edit',
                data: [obj],
                onManager: this.onManager,
                refresh: this.refresh,
              })
            },
          },
          {
            label: this.$t('aice.aiproxy.rotate.action'),
            permission: 'ai_virtual_keys_perform_rotate',
            hidden: !!obj.revoked_at,
            action: () => {
              this.createDialog('AiVirtualKeyRotateDialog', {
                data: [obj],
                onManager: this.onManager,
                refresh: this.refresh,
              })
            },
          },
          ...getAiproxyRowEnabledActions(this, obj, 'ai_virtual_keys', this.$t('aice.aiproxy.virtual_key')),
          {
            label: this.$t('aice.aiproxy.revoke.action'),
            permission: 'ai_virtual_keys_perform_revoke',
            hidden: !!obj.revoked_at,
            action: () => {
              this.createDialog('ConfirmDialog', {
                title: this.$t('aice.aiproxy.revoke.title'),
                content: this.$t('aice.aiproxy.revoke.confirm'),
                onOk: async () => {
                  await this.onManager('performAction', {
                    id: obj.id,
                    managerArgs: {
                      action: 'revoke',
                      data: {},
                    },
                  })
                  this.$message.success(this.$t('aice.aiproxy.revoke.success'))
                  if (this.refresh) this.refresh()
                },
              })
            },
          },
          {
            label: this.$t('table.action.delete'),
            permission: 'ai_virtual_keys_delete',
            action: () => {
              this.createDialog('DeleteResDialog', {
                vm: this,
                data: [obj],
                columns: this.columns,
                title: this.$t('table.action.delete'),
                name: this.$t('aice.aiproxy.virtual_key'),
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
