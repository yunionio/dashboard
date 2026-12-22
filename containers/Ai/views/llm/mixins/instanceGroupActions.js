import i18n from '@/locales'

function formatLlmServerStatus (vm, status) {
  if (!status) return '-'
  const key = `status.server.${status}`
  return vm.$te(key) ? vm.$t(key) : status
}

function batchLlmStatusTooltip (vm, items, predicate) {
  const blocked = items.find(item => !predicate(item))
  if (!blocked) return null
  return i18n.t('cloudenv.text_368', [formatLlmServerStatus(vm, blocked.status)])
}

export default {
  data () {
    return {
      instanceGroupActions: [
        {
          label: this.$t('compute.text_272'),
          permission: 'llms_perform_start',
          requireListSelect: true,
          action: () => {
            this.createDialog('LlmBatchConfirmDialog', {
              data: this.list.selectedItems,
              columns: this.columns,
              onManager: this.onManager,
              action: 'start',
              actionText: this.$t('compute.text_272'),
              steadyStatus: 'running',
            })
          },
          meta: () => {
            let ret = {
              validate: true,
              tooltip: null,
            }
            ret = this.$isValidateResourceLock(this.list.selectedItems, () => {
              const items = this.list.selectedItems || []
              ret.validate = items.every(item => item.status === 'ready')
              if (!ret.validate && !ret.tooltip) {
                ret.tooltip = batchLlmStatusTooltip(this, items, item => item.status === 'ready')
              }
              return ret
            })
            return ret
          },
        },
        {
          label: this.$t('compute.text_274'),
          permission: 'llms_perform_restart',
          requireListSelect: true,
          action: () => {
            this.createDialog('LlmBatchConfirmDialog', {
              data: this.list.selectedItems,
              columns: this.columns,
              onManager: this.onManager,
              action: 'restart',
              actionText: this.$t('compute.text_274'),
              steadyStatus: 'running',
            })
          },
          meta: () => {
            let ret = {
              validate: true,
              tooltip: null,
            }
            ret = this.$isValidateResourceLock(this.list.selectedItems, () => {
              const items = this.list.selectedItems || []
              const allowed = item => ['running', 'stop_fail', 'ready'].includes(item.status)
              ret.validate = items.every(allowed)
              if (!ret.validate && !ret.tooltip) {
                ret.tooltip = batchLlmStatusTooltip(this, items, allowed)
              }
              return ret
            })
            return ret
          },
        },
        {
          label: this.$t('common.text00043'),
          permission: 'llms_perform_syncstatus',
          requireListSelect: true,
          action: () => {
            this.onManager('batchPerformAction', {
              steadyStatus: ['running', 'ready'],
              managerArgs: {
                action: 'syncstatus',
              },
            })
          },
        },
        {
          label: this.$t('compute.text_275'),
          requireListSelect: true,
          actions: () => {
            return [
              {
                label: this.$t('compute.perform_change_owner', [this.$t('dictionary.project')]),
                permission: 'llms_perform_public',
                requireListSelect: true,
                action: () => {
                  this.createDialog('ChangeOwenrDialog', {
                    data: this.list.selectedItems,
                    columns: this.columns,
                    onManager: this.onManager,
                    refresh: this.refresh,
                    resource: 'llms',
                  })
                },
              },
              {
                label: this.$t('compute.text_273'),
                permission: 'llms_perform_stop',
                requireListSelect: true,
                action: () => {
                  this.createDialog('LlmBatchConfirmDialog', {
                    data: this.list.selectedItems,
                    columns: this.columns,
                    onManager: this.onManager,
                    action: 'stop',
                    actionText: this.$t('compute.text_273'),
                    steadyStatus: 'ready',
                  })
                },
                meta: () => {
                  let ret = {
                    validate: true,
                    tooltip: null,
                  }
                  ret = this.$isValidateResourceLock(this.list.selectedItems, () => {
                    const items = this.list.selectedItems || []
                    ret.validate = items.every(item => item.status === 'running')
                    if (!ret.validate && !ret.tooltip) {
                      ret.tooltip = batchLlmStatusTooltip(this, items, item => item.status === 'running')
                    }
                    return ret
                  })
                  return ret
                },
              },
              {
                label: this.$t('table.action.delete'),
                permission: 'llms_delete',
                requireListSelect: true,
                action: () => {
                  this.createDialog('DeleteResDialog', {
                    vm: this,
                    data: this.list.selectedItems,
                    columns: this.columns,
                    title: this.$t('table.action.delete'),
                    name: this.$t('aice.llm'),
                    onManager: this.onManager,
                  })
                },
                meta: () => this.$getDeleteResult(this.list.selectedItems),
              },
            ]
          },
        },
      ],
    }
  },
}
