import i18n from '@/locales'

export default {
  created () {
    this.pM = new this.$Manager('cloudproviders')
    const ownerDomain = obj => this.$store.getters.isAdminMode || obj.cloudaccount_domain_id === this.$store.getters.userInfo.projectDomainId
    this.singleActions = [
      {
        label: i18n.t('cloudenv.text_363'),
        action: obj => {
          this.createDialog('cloudproviderregionsSetAutoSyncDialog', {
            data: [obj],
            columns: this.columns,
            refresh: this.refresh,
            cloudproviderId: this.cloudproviderId,
          })
        },
        meta: obj => {
          const validate = ownerDomain(obj)
          return {
            validate,
            tooltip: validate ? null : i18n.t('common_716'),
          }
        },
      },
      {
        label: i18n.t('common.sync_resource'),
        permission: 'cloudaccounts_perform_sync',
        action: obj => {
          this.createDialog('FullSyncResourceDialog', {
            title: this.$t('common.sync_resource'),
            name: this.$t('cloudenv.text_10'),
            action: this.$t('common.sync_resource'),
            steadyStatus: this.list.steadyStatus,
            data: [obj],
            columns: this.columns,
            callback: () => {
              this.list.refresh()
            },
          })
        },
        meta: obj => {
          if (obj.enable_auto_sync && obj.cloudprovider_sync_status !== 'idle') {
            return {
              validate: false,
              tooltip: i18n.t('cloudenv.text_313'),
            }
          }
          return {
            validate: true,
          }
        },
        hidden: obj => obj.sync_status !== 'idle',
      },
      // 同步中：取消区域同步任务
      {
        label: i18n.t('cloudenv.sync_task.cancel_sync'),
        permission: 'cloudaccountsynctasks_perform_cancel',
        action: obj => this.handleCancelProviderRegionSync(obj),
        meta: obj => {
          const validate = ownerDomain(obj)
          return {
            validate,
            tooltip: validate ? null : i18n.t('common_716'),
          }
        },
        hidden: obj => obj.sync_status === 'idle',
      },
      {
        label: i18n.t('cloudenv.text_463'),
        action: obj => {
          this.createDialog('cloudproviderregionsSyncResourceInfoDialog', {
            title: this.$t('cloudenv.text_463'),
            name: this.$t('cloudenv.text_10'),
            data: [obj],
          })
        },
      },
    ]
  },
}
