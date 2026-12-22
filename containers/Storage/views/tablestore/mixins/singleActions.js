import i18n from '@/locales'

export default {
  created () {
    this.singleActions = [
      {
        label: i18n.t('storage.text_100'),
        permission: 'tablestores_perform_syncstatus',
        action: (row) => {
          this.onManager('performAction', {
            steadyStatus: ['running'],
            id: row.id,
            managerArgs: {
              action: 'syncstatus',
            },
          })
        },
        meta: row => {
          const validate = row.status !== 'sync_status'
          return {
            validate,
            tooltip: !validate ? i18n.t('common.validate.status_not_allow', [i18n.t('status.sync.syncing')]) : null,
          }
        },
      },
    ]
  },
}
