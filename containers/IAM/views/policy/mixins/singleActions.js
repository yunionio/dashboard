import { mapGetters } from 'vuex'
import i18n from '@/locales'
import {
  getSetPublicAction,
} from '@/utils/common/tableActions'

export default {
  computed: mapGetters(['isAdminMode', 'l3PermissionEnable']),
  created () {
    this.singleActions = [
      {
        label: i18n.t('system.text_152'),
        permission: 'policies_update',
        action: obj => {
          this.$router.push({
            path: '/policy/update',
            query: {
              policyName: obj.type,
              id: obj.id,
            },
          })
        },
        meta: (obj) => {
          const ret = {
            validate: true,
          }
          const ownerDomain = this.$store.getters.isAdminMode || obj.domain_id === this.$store.getters.userInfo.projectDomainId
          if (!ownerDomain) {
            ret.validate = false
            ret.tooltip = this.$t('common_716')
            return ret
          }
          if (obj.is_system) {
            ret.validate = false
            ret.tooltip = this.$t('policy.tooltip.system_policy')
            return ret
          }
          return ret
        },
      },
      {
        label: i18n.t('system.text_153'),
        actions: obj => {
          return [
            {
              label: i18n.t('system.text_225'),
              permission: 'policies_update',
              action: () => {
                this.createDialog('DisableDialog', {
                  title: i18n.t('system.text_342', [i18n.t('dictionary.policy')]),
                  name: this.$t('dictionary.policy'),
                  columns: this.columns,
                  data: [obj],
                  ok: async () => {
                    try {
                      const response = await this.onManager('performAction', {
                        id: obj.id,
                        managerArgs: {
                          action: 'enable',
                        },
                      })
                      return response
                    } catch (error) {
                      throw error
                    }
                  },
                })
              },
              meta: () => {
                const validate = !obj.enabled && this.isOwnerPublic(obj)
                let tooltip = null
                if (!validate) {
                  if (!this.isOwnerPublic(obj)) {
                    tooltip = this.$t('common_716')
                  } else if (obj.enabled) {
                    tooltip = this.$t('common.enabled_switch.already_enabled')
                  }
                }
                return { validate, tooltip }
              },
            },
            {
              label: i18n.t('system.text_226'),
              permission: 'policies_update',
              action: () => {
                this.createDialog('DisableDialog', {
                  alert: i18n.t('system.text_434'),
                  title: i18n.t('system.text_341', [i18n.t('dictionary.policy')]),
                  name: this.$t('dictionary.policy'),
                  columns: this.columns,
                  data: [obj],
                  ok: async () => {
                    try {
                      const response = await this.onManager('performAction', {
                        id: obj.id,
                        managerArgs: {
                          action: 'disable',
                        },
                      })
                      return response
                    } catch (error) {
                      throw error
                    }
                  },
                })
              },
              meta: () => {
                const validate = obj.enabled && this.isOwnerPublic(obj)
                let tooltip = null
                if (!validate) {
                  if (!this.isOwnerPublic(obj)) {
                    tooltip = this.$t('common_716')
                  } else if (!obj.enabled) {
                    tooltip = this.$t('common.enabled_switch.already_disabled')
                  }
                }
                return { validate, tooltip }
              },
            },
            {
              label: this.$t('table.action.clone'),
              permission: 'policies_create',
              action: () => {
                this.createDialog('PolicyCloneDialog', {
                  data: [obj],
                  columns: this.columns,
                  success: () => {
                    this.refresh()
                  },
                })
              },
            },
            // {
            //   label: i18n.t('system.text_435'),
            //   action: () => {
            //     this.onManager('performAction', {
            //       id: obj.id,
            //       managerArgs: {
            //         action: 'public',
            //       },
            //     })
            //   },
            //   meta: () => {
            //     const ret = {
            //       validate: false,
            //     }
            //     if (!this.isAdminMode || !this.l3PermissionEnable) {
            //       return ret
            //     }
            //     if (obj.is_system) {
            //       ret.tooltip = this.$t('policy.tooltip.system_policy')
            //       return ret
            //     }
            //     ret.validate = !obj.is_public && this.isOwnerPublic(obj)
            //     return ret
            //   },
            // },
            // {
            //   label: i18n.t('system.text_436'),
            //   action: () => {
            //     this.onManager('performAction', {
            //       id: obj.id,
            //       managerArgs: {
            //         action: 'private',
            //       },
            //     })
            //   },
            //   meta: () => {
            //     const ret = {
            //       validate: false,
            //     }
            //     if (!this.isAdminMode || !this.l3PermissionEnable) {
            //       return ret
            //     }
            //     if (obj.is_system) {
            //       ret.tooltip = this.$t('policy.tooltip.system_policy')
            //       return ret
            //     }
            //     ret.validate = obj.is_public && this.isOwnerPublic(obj)
            //     return ret
            //   },
            // },
            getSetPublicAction(this, {
              name: this.$t('res.policy'),
              scope: 'domain',
              resource: 'policies',
              apiVersion: 'v1',
              noCandidateDomains: true,
            }, {
              meta: () => {
                if (obj.is_system) {
                  return {
                    validate: false,
                    tooltip: this.$t('policy.tooltip.system_policy'),
                  }
                }
                return { validate: true }
              },
            }),
            {
              label: i18n.t('system.text_129'),
              permission: 'policies_delete',
              action: () => {
                this.createDialog('DeleteResDialog', {
                  vm: this,
                  data: [obj],
                  columns: this.columns,
                  title: i18n.t('system.text_129'),
                  onManager: this.onManager,
                  name: this.$t('dictionary.policy'),
                })
              },
              meta: () => this.$getDeleteResult(obj),
            },
          ]
        },
      },
    ]
  },
}
