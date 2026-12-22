import { mapGetters } from 'vuex'
import i18n from '@/locales'

export default {
  computed: mapGetters(['isAdminMode']),
  created () {
    this.singleActions = [
      {
        label: i18n.t('cloudenv.text_454'),
        permission: 'schedtags_perform_set_resource',
        action: obj => {
          this.createDialog('AssociatedResourcesDialog', {
            data: [obj],
            columns: this.columns,
            onManager: this.onManager,
          })
        },
        meta: () => {
          const ret = {
            validate: true,
            tooltip: null,
          }
          if (!this.isAdminMode) {
            ret.validate = false
            ret.tooltip = i18n.t('cloudenv.text_315')
            return ret
          }
          return ret
        },
      },
      {
        label: i18n.t('cloudenv.text_311'),
        actions: obj => {
          return [

            {
              label: i18n.t('cloudenv.text_423'),
              permission: 'schedtags_perform_set_scope',
              action: obj => {
                this.createDialog('SetOwnerDialog', {
                  data: [obj],
                  columns: this.columns,
                  title: i18n.t('cloudenv.text_423'),
                  tipName: i18n.t('cloudenv.text_18'),
                  onManager: this.onManager,
                  tipname: this.$t('dictionary.schedtag'),
                  action: i18n.t('cloudenv.text_423'),
                })
              },
              meta: () => {
                const ret = {
                  validate: true,
                  tooltip: null,
                }
                if (!this.isAdminMode) {
                  ret.validate = false
                  ret.tooltip = i18n.t('cloudenv.text_315')
                }
                return ret
              },
            },
            {
              label: i18n.t('cloudenv.text_422'),
              permission: 'schedtags_update',
              action: obj => {
                this.createDialog('SetStrategyDialog', {
                  data: [obj],
                  columns: this.columns,
                  title: i18n.t('cloudenv.text_422'),
                  onManager: this.onManager,
                })
              },
              meta: () => {
                const ret = {
                  validate: true,
                  tooltip: null,
                }
                if (!this.isAdminMode) {
                  ret.validate = false
                  ret.tooltip = i18n.t('cloudenv.text_315')
                }
                return ret
              },
            },
            {
              label: i18n.t('cloudenv.text_108'),
              permission: 'schedtags_delete',
              action: obj => {
                this.createDialog('DeleteResDialog', {
                  vm: this,
                  data: [obj],
                  columns: this.columns,
                  title: i18n.t('cloudenv.text_108'),
                  name: this.$t('dictionary.schedtag'),
                  onManager: this.onManager,
                  success: () => {
                    this.destroySidePages()
                  },
                })
              },
              meta: obj => {
                if (!this.isAdminMode) {
                  return {
                    validate: false,
                    tooltip: i18n.t('cloudenv.text_315'),
                  }
                }
                return this.$getDeleteResult(obj)
              },
            },
          ]
        },
      },
    ]
  },
}
