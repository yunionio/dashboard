import i18n from '@/locales'
export default {
  created () {
    this.singleActions = [
      {
        label: i18n.t('scope.text_19'),
        action: (obj) => {
          this.onManager('update', {
            id: obj.id,
            managerArgs: {
              data: {
                enabled: true,
              },
            },
          })
        },
        meta: (obj) => {
          const validate = !obj.enabled
          return {
            validate,
            tooltip: validate ? null : i18n.t('cloudenv.text_368', [i18n.t('status.enabled.true')]),
          }
        },
      },
      {
        label: i18n.t('scope.text_20'),
        action: (obj) => {
          this.onManager('update', {
            id: obj.id,
            managerArgs: {
              data: {
                enabled: false,
              },
            },
          })
        },
        meta: (obj) => {
          const validate = obj.enabled
          return {
            validate,
            tooltip: validate ? null : i18n.t('cloudenv.text_368', [i18n.t('status.enabled.false')]),
          }
        },
      },
      {
        label: i18n.t('scope.text_18'),
        action: (obj) => {
          this.createDialog('DeleteResDialog', {
            vm: this,
            data: [obj],
            columns: this.columns,
            title: i18n.t('scope.text_18'),
            name: this.$t('common_631'),
            onManager: this.onManager,
          })
        },
        meta: (obj) => this.$getDeleteResult(obj),
      },
    ]
  },
}
