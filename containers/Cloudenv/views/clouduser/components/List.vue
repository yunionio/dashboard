<template>
  <page-list
    :list="list"
    :columns="columns"
    :group-actions="groupActions"
    :single-actions="singleActions"
    :export-data-options="exportDataOptions" />
</template>

<script>
import get from 'lodash/get'
import * as R from 'ramda'
import { mapGetters } from 'vuex'
import WindowsMixin from '@/mixins/windows'
import ListMixin from '@/mixins/list'
import expectStatus from '@/constants/expectStatus'
import { getDistinctFieldFilter } from '@/utils/common/tableFilter'
import ColumnsMixin from '../mixins/columns'
import SingleActionsMixin from '../mixins/singleActions'

export default {
  name: 'ClouduserList',
  mixins: [WindowsMixin, ListMixin, ColumnsMixin, SingleActionsMixin],
  props: {
    id: String,
    getParams: {
      type: [Object, Function],
      default: () => ({}),
    },
    cloudaccount: Object,
  },
  data () {
    return {
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'cloudusers',
        apiVersion: 'v1',
        getParams: this.getParam,
        steadyStatus: Object.values(expectStatus.clouduser).flat(),
        filterOptions: {
          name: {
            label: this.$t('cloudenv.clouduser_list_t1'),
          },
          owner_name: {
            label: this.$t('cloudenv.clouduser_list_t4'),
          },
          cloudaccount: getDistinctFieldFilter({
            field: 'account',
            type: 'extra_field',
            label: this.$t('common.text00108'),
          }),
        },
      }),
      groupActions: [
        {
          label: this.$t('common.create'),
          permission: 'clouduser_create',
          action: () => {
            this.createDialog('ClouduserCreateDialog', {
              onManager: this.onManager,
              cloudaccount: this.cloudaccount,
              defaultDomainId: this.userInfo.projectDomainId,
              defaultProjectId: this.userInfo.projectId,
              userId: this.userInfo.id,
            })
          },
          meta: () => {
            return {
              validate: (this.$store.getters.isAdminMode || get(this.cloudaccount, 'domain_id') === this.$store.getters.userInfo.projectDomainId) && this.isNormalStatus(),
              buttonType: 'primary',
            }
          },
        },
        {
          label: this.$t('common.batchAction'),
          requireListSelect: true,
          actions: () => {
            return [
              {
                label: this.$t('common.delete'),
                permission: 'clouduser_delete',
                requireListSelect: true,
                action: () => {
                  this.createDialog('DeleteResDialog', {
                    vm: this,
                    data: this.list.selectedItems,
                    columns: this.columns,
                    title: this.$t('common.delete'),
                    name: this.$t('dictionary.clouduser'),
                    onManager: this.onManager,
                  })
                },
                meta: () => this.$getDeleteResult(this.list.selectedItems),
              },
              {
                label: this.$t('iam.enable_console_login'),
                requireListSelect: true,
                permission: 'clouduser_perform_enable_console_login',
                action: (obj) => {
                  this.createDialog('ClouduserSetConsoleLoginDialog', {
                    vm: this,
                    data: this.list.selectedItems,
                    columns: this.columns,
                    title: this.$t('iam.enable_console_login'),
                    name: this.$t('dictionary.clouduser'),
                    onManager: this.onManager,
                    action: 'enable-console-login',
                  })
                },
                meta: (obj) => {
                  const validate = this.list.selectedItems.some(item => !item.is_console_login)
                  return {
                    validate,
                    tooltip: validate ? null : this.$t('cloudenv.text_368', [this.$t('cloudenv.clouduser_console_login_enabled')]),
                  }
                },
                hidden: () => !this.$appConfig.isPrivate,
              },
              {
                label: this.$t('iam.disable_console_login'),
                requireListSelect: true,
                permission: 'clouduser_disable_console_login',
                action: (obj) => {
                  this.createDialog('ClouduserSetConsoleLoginDialog', {
                    vm: this,
                    data: this.list.selectedItems,
                    columns: this.columns,
                    title: this.$t('iam.disable_console_login'),
                    name: this.$t('dictionary.clouduser'),
                    onManager: this.onManager,
                    action: 'disable-console-login',
                  })
                },
                meta: (obj) => {
                  const validate = this.list.selectedItems.some(item => item.is_console_login)
                  return {
                    validate,
                    tooltip: validate ? null : this.$t('cloudenv.text_368', [this.$t('cloudenv.clouduser_console_login_disabled')]),
                  }
                },
                hidden: () => !this.$appConfig.isPrivate,
              },
            ]
          },
          meta: () => {
            return {
              validate: (this.$store.getters.isAdminMode || get(this.cloudaccount, 'domain_id') === this.$store.getters.userInfo.projectDomainId) && this.isNormalStatus(),
            }
          },
        },
      ],
    }
  },
  computed: {
    ...mapGetters(['userInfo']),
    exportDataOptions () {
      return {
        title: this.$t('dictionary.clouduser'),
        downloadType: 'local',
        items: [
          { field: 'id', title: 'ID' },
          ...this.columns,
          { field: 'manager', title: this.$t('common_624', [this.$t('dictionary.cloudprovider')]) },
        ],
      }
    },
  },
  created () {
    this.initSidePageTab('clouduser-detail')
    this.list.fetchData()
  },
  methods: {
    getParam () {
      const ret = {
        details: true,
        ...(R.is(Function, this.getParams) ? this.getParams() : this.getParams),
      }
      return ret
    },
  },
}
</script>
