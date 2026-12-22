<template>
  <page-list
    :list="list"
    :columns="columns"
    :group-actions="groupActions"
    :single-actions="singleActions"
    :showSearchbox="showSearchbox"
    :showGroupActions="showGroupActions"
    :export-data-options="exportDataOptions" />
</template>

<script>
import { mapGetters } from 'vuex'
import WindowsMixin from '@/mixins/windows'
import ListMixin from '@/mixins/list'
import { getProjectDomainFilter, getEnabledFilter, getCreatedAtFilter } from '@/utils/common/tableFilter'
import {
  getSetPublicAction,
} from '@/utils/common/tableActions'
import GlobalSearchMixin from '@/mixins/globalSearch'
import SingleActionsMixin from '../mixins/singleActions'
import ColumnsMixin from '../mixins/columns'

export default {
  name: 'PolicyList',
  mixins: [WindowsMixin, ListMixin, GlobalSearchMixin, ColumnsMixin, SingleActionsMixin],
  props: {
    id: String,
    getParams: {
      type: Object,
    },
    type: String,
  },
  data () {
    return {
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'policies',
        apiVersion: 'v1',
        getParams: this.getParam,
        filterOptions: {
          id: {
            label: this.$t('table.title.id'),
          },
          name: {
            label: this.$t('system.text_101'),
            filter: true,
            formatter: val => {
              return `name.contains("${val}")`
            },
          },
          project_domain: getProjectDomainFilter(),
          enabled: getEnabledFilter(),
          created_at: getCreatedAtFilter(),
        },
        responseData: this.responseData,
        hiddenColumns: ['created_at'],
      }),
      groupActions: [
        {
          label: this.$t('system.text_128'),
          permission: 'policies_create',
          action: () => {
            this.$router.push('/policy/create')
          },
          meta: () => {
            return {
              buttonType: 'primary',
            }
          },
        },
        {
          label: this.$t('system.text_226'),
          permission: 'policies_update',
          requireListSelect: true,
          action: () => {
            this.createDialog('DisableDialog', {
              title: this.$t('system.text_341', [this.$t('dictionary.policy')]),
              name: this.$t('dictionary.policy'),
              columns: this.columns,
              data: this.list.selectedItems,
              ok: async () => {
                try {
                  const response = await this.list.batchPerformAction('disable')
                  return response
                } catch (error) {
                  throw error
                }
              },
            })
          },
          meta: () => {
            let validate = true
            let tooltip = null
            if (this.list.selectedItems.some(item => item.enabled === false)) {
              validate = false
              tooltip = this.$t('common.enabled_switch.already_disabled')
            }
            if (this.list.selectedItems.some(item => !this.isOwnerPublic(item))) {
              validate = false
              tooltip = tooltip || this.$t('common_716')
            }
            return {
              validate,
              tooltip,
            }
          },
        },
        {
          label: this.$t('system.text_225'),
          permission: 'policies_update',
          requireListSelect: true,
          action: () => {
            this.createDialog('DisableDialog', {
              title: this.$t('system.text_342', [this.$t('dictionary.policy')]),
              name: this.$t('dictionary.policy'),
              columns: this.columns,
              data: this.list.selectedItems,
              ok: async () => {
                try {
                  const response = await this.list.batchPerformAction('enable')
                  return response
                } catch (error) {
                  throw error
                }
              },
            })
          },
          meta: () => {
            let validate = true
            let tooltip = null
            if (this.list.selectedItems.some(item => item.enabled === true)) {
              validate = false
              tooltip = this.$t('common.enabled_switch.already_enabled')
            }
            if (this.list.selectedItems.some(item => !this.isOwnerPublic(item))) {
              validate = false
              tooltip = tooltip || this.$t('common_716')
            }
            return {
              validate,
              tooltip,
            }
          },
        },
        getSetPublicAction(this, {
          name: this.$t('res.policy'),
          scope: 'domain',
          resource: 'policies',
          apiVersion: 'v1',
          noCandidateDomains: true,
        }, {
          permission: 'policies_perform_public',
          requireListSelect: true,
          meta: () => {
            if (this.list.selectedItems.some(obj => obj.is_system)) {
              return {
                validate: false,
                tooltip: this.$t('policy.tooltip.system_policy'),
              }
            }
            return {
              validate: true,
            }
          },
        }),
        {
          label: this.$t('system.text_129'),
          permission: 'policies_delete',
          requireListSelect: true,
          action: () => {
            this.createDialog('DeleteResDialog', {
              vm: this,
              data: this.list.selectedItems,
              columns: this.columns,
              title: this.$t('system.text_129'),
              name: this.$t('dictionary.policy'),
              onManager: this.onManager,
            })
          },
          meta: () => this.$getDeleteResult(this.list.selectedItems),
        },
      ],
    }
  },
  computed: {
    ...mapGetters(['isAdminMode', 'userInfo']),
    exportDataOptions () {
      return {
        title: this.$t('dictionary.policy'),
        downloadType: 'local',
        items: [
          { label: 'ID', field: 'id' },
          ...this.columns,
        ],
      }
    },
  },
  watch: {
    type (val) {
      this.$nextTick(() => {
        this.list.fetchData(0)
      })
    },
  },
  created () {
    this.initSidePageTab('policy-detail')
    this.list.fetchData()
  },
  methods: {
    getParam () {
      const ret = {
        ...this.getParams,
        details: true,
      }
      if (this.type === 'custom') {
        ret.is_system = false
        return ret
      }
      if (this.type === 'system') {
        ret.is_system = true
        return ret
      }
      return ret
    },
    isOwnerPublic (obj) {
      // fix by http://bug.yunion.io/zentao/bug-view-2958.html 共享的权限在其他域下时应该不能做任何操作
      if (obj.is_public) {
        if (this.isAdminMode) return true
        if (obj.domain_id !== this.userInfo.domain.id) return false
      }
      return true
    },
    handleOpenSidepage (row) {
      this.sidePageTriggerHandle(this, 'PolicySidePage', {
        id: row.id,
        resource: 'policies',
        apiVersion: 'v1',
        getParams: this.getParam,
      }, {
        list: this.list,
      })
    },
  },
}
</script>
