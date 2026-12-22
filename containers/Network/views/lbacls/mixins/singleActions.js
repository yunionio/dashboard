import { mapGetters } from 'vuex'
import i18n from '@/locales'
import { getSetPublicAction } from '@/utils/common/tableActions'

export default {
  created () {
    this.singleActions = [
      {
        label: i18n.t('network.text_130'),
        permission: 'loadbalanceracls_update',
        action: (obj) => {
          this.createDialog('LbaclsCreateDialog', {
            title: i18n.t('network.text_130'),
            data: [obj],
            columns: this.columns,
            onManager: this.onManager,
            type: 'update',
          })
        },
      },
      {
        label: i18n.t('network.text_129'),
        actions: obj => {
          return [
            {
              label: i18n.t('network.text_225', [i18n.t('dictionary.project')]),
              permission: 'loadbalanceracls_perform_change_owner',
              action: () => {
                this.createDialog('ChangeOwenrDialog', {
                  data: [obj],
                  columns: this.columns,
                  name: this.$t('network.text_715'),
                  onManager: this.onManager,
                  resource: 'loadbalanceracls',
                })
              },
              meta: () => {
                if (this.isProjectMode) {
                  return {
                    validate: false,
                    tooltip: i18n.t('monitor.text_9', [this.$t('dictionary.domain')]),
                  }
                }
                if (obj.is_public) {
                  return {
                    validate: false,
                    tooltip: this.$t('common_280'),
                  }
                }
                const validate = this.isPower(obj)
                return {
                  validate,
                  tooltip: !validate ? i18n.t('network.text_627') : null,
                }
              },
            },
            getSetPublicAction(this, {
              name: this.$t('network.text_715'),
              scope: 'project',
              resource: 'loadbalanceracls',
            }, {
              permission: 'loadbalanceracls_perform_public',
            }),
            {
              label: i18n.t('network.text_131'),
              permission: 'loadbalanceracls_delete',
              action: () => {
                this.createDialog('DeleteResDialog', {
                  vm: this,
                  title: i18n.t('network.text_131'),
                  name: this.$t('network.text_715'),
                  alert: this.$t('network.text_767'),
                  data: [obj],
                  columns: this.columns,
                  onManager: this.onManager,
                })
              },
              meta: () => this.$getDeleteResult(obj),
            },
          ]
        },
      },
    ]
  },
  computed: {
    ...mapGetters(['isAdminMode', 'isDomainMode', 'userInfo', 'isProjectMode']),
  },
  methods: {
    isPower (obj) {
      if (this.isAdminMode) return true
      if (this.isDomainMode) return obj.domain_id === this.userInfo.projectDomainId
      return obj.tenant_id === this.userInfo.projectId
    },
  },
}
