<template>
  <page-list
    :list="list"
    :columns="columns"
    :group-actions="groupActions"
    :single-actions="singleActions"
    :export-data-options="exportDataOptions" />
</template>

<script>
import WindowsMixin from '@/mixins/windows'
import ListMixin from '@/mixins/list'
import { getNameFilter } from '@/utils/common/tableFilter'
import SingleActionsMixin from '../mixins/singleActions'
import ColumnsMixin from '../mixins/columns'
import { getLlmCacheSteadyStatus } from '../utils/steadyStatus'

export default {
  name: 'LlmCacheServiceList',
  mixins: [WindowsMixin, ListMixin, ColumnsMixin, SingleActionsMixin],
  props: {
    id: String,
    getParams: {
      type: Object,
      default: () => ({}),
    },
  },
  data () {
    return {
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'llm_cache_services',
        getParams: this.getParam,
        steadyStatus: getLlmCacheSteadyStatus(),
        filterOptions: {
          name: getNameFilter(),
        },
      }),
      groupActions: [
        {
          label: this.$t('common.create'),
          action: () => this.$router.push({ name: 'LlmCacheServiceCreate' }),
          meta: () => ({ buttonType: 'primary', validate: true }),
        },
        {
          label: this.$t('common.text00043'),
          action: () => {
            this.onManager('batchPerformAction', {
              steadyStatus: getLlmCacheSteadyStatus(),
              managerArgs: {
                action: 'syncstatus',
                data: {},
              },
            })
          },
          meta: () => ({
            validate: this.list.selectedItems.length > 0,
          }),
        },
        {
          label: this.$t('table.action.delete'),
          action: () => {
            this.createDialog('DeleteResDialog', {
              vm: this,
              data: this.list.selectedItems,
              columns: this.columns,
              title: this.$t('table.action.delete'),
              name: this.$t('aice.llm_cache_service'),
              onManager: this.onManager,
            })
          },
          meta: () => ({ validate: this.list.selected.length }),
        },
      ],
    }
  },
  computed: {
    exportDataOptions () {
      return {
        items: this.columns.map(c => ({ label: c.title, key: c.field })).filter(i => i.key),
      }
    },
  },
  created () {
    this.initSidePageTab('detail')
    this.list.fetchData()
  },
  methods: {
    getParam () {
      return {
        ...this.getParams,
        details: true,
      }
    },
    handleOpenSidepage (row) {
      this.sidePageTriggerHandle(this, 'LlmCacheServiceSidePage', {
        id: row.id,
        resource: 'llm_cache_services',
        getParams: this.getParam,
      }, {
        list: this.list,
      })
    },
  },
}
</script>
