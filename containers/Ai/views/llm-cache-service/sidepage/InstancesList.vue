<template>
  <page-list
    :list="list"
    :columns="columns"
    :single-actions="singleActions"
    :show-searchbox="false"
    :show-tag-filter="false" />
</template>

<script>
import expectStatus from '@/constants/expectStatus'
import WindowsMixin from '@/mixins/windows'
import ListMixin from '@/mixins/list'
import { getNameDescriptionTableColumn, getStatusTableColumn, getTimeTableColumn } from '@/utils/common/tableColumn'
import { getLlmIpColumn } from '@Ai/views/llm/utils/columns'

export default {
  name: 'LlmCacheServiceInstancesList',
  mixins: [
    WindowsMixin,
    ListMixin,
  ],
  inheritAttrs: false,
  props: {
    id: String,
    resId: String,
    data: {
      type: Object,
      required: true,
    },
  },
  data () {
    return {
      list: this.$list.createList(this, {
        id: this.id || 'LlmCacheServiceInstancesList',
        resource: 'llms',
        getParams: this.getParam,
        steadyStatus: {
          status: Object.values(expectStatus.server).flat(),
          llm_status: Object.values(expectStatus.container).flat(),
        },
        filterOptions: {
          lmcache_role: {
            label: this.$t('aice.llm_cache_service.role'),
            dropdown: true,
            items: [
              { label: this.$t('aice.llm_cache_service.role.server'), key: 'server' },
              { label: this.$t('aice.llm_cache_service.role.coordinator'), key: 'coordinator' },
            ],
          },
        },
        fetchDataCb: (response) => {
          this.enrichLlmRowsWithCmpInfo(response)
        },
      }),
    }
  },
  created () {
    this.serverManager = new this.$Manager('servers')
    this.columns = [
      getNameDescriptionTableColumn({
        onManager: this.onManager,
        hideField: true,
        slotCallback: row => {
          return (
            <side-page-trigger onTrigger={() => this.handleOpenSidepage(row)}>{row.name}</side-page-trigger>
          )
        },
      }),
      getStatusTableColumn({ statusModule: 'server' }),
      getStatusTableColumn({
        field: 'llm_status',
        statusModule: 'container',
        title: this.$t('aice.container_status'),
      }),
      {
        field: 'lmcache_role',
        title: this.$t('aice.llm_cache_service.role'),
        width: 120,
        formatter: ({ row }) => this.formatRole(this.rowRole(row)),
      },
      {
        field: 'host',
        title: this.$t('dictionary.host'),
        width: 160,
        slots: {
          default: ({ row }) => {
            const text = this.formatHost(row)
            if (!row.host_id) return text
            return [
              <side-page-trigger permission="hosts_get" name="HostSidePage" id={row.host_id} vm={this}>{text}</side-page-trigger>,
            ]
          },
        },
      },
      getLlmIpColumn(),
      {
        field: 'ports',
        title: this.$t('aice.llm_cache_service.ports'),
        minWidth: 180,
        formatter: ({ row }) => this.formatPorts(row),
      },
      getTimeTableColumn(),
    ]
    this.singleActions = [
      {
        label: this.$t('common.text00043'),
        permission: 'llms_perform_syncstatus',
        action: (obj) => {
          this.onManager('batchPerformAction', {
            steadyStatus: ['running', 'ready'],
            id: [obj.id],
            managerArgs: {
              action: 'syncstatus',
            },
          })
        },
      },
      {
        label: this.$t('compute.repo.terminal'),
        actions: (obj) => {
          const data = obj.cmp_info || {}
          const containers = data.containers || []
          return containers.map(item => {
            return {
              label: item.name,
              action: async () => {
                const connectRes = await this.fetchConnectUrl(item.id)
                this.openWebConsole(connectRes)
              },
            }
          })
        },
        meta: (obj) => {
          const data = obj.cmp_info || {}
          const ret = { validate: true }
          if (!data.containers?.length) {
            ret.validate = false
            return ret
          }
          if (data.status !== 'running' && data.status !== 'probing') {
            ret.tooltip = this.$t('compute.repo.helper.terminal', [this.$t('compute.vminstance-container')])
            ret.validate = false
          }
          return ret
        },
      },
    ]
    this.list.fetchData()
  },
  methods: {
    getParam () {
      return {
        owner_kind: 'llm_cache_service',
        owner_id: this.data.id,
        details: true,
      }
    },
    rowRole (row) {
      return row.lmcache_role || row.llm_spec?.lmcache?.role || ''
    },
    formatRole (role) {
      if (!role) return '-'
      const key = `aice.llm_cache_service.role.${role}`
      return this.$te(key) ? this.$t(key) : role
    },
    formatHost (row) {
      if (row.host) return row.host
      if (row.host_id) return row.host_id
      const status = String(row.status || '').toLowerCase()
      if (['creating', 'starting', 'probing'].includes(status) || status.startsWith('start_')) {
        return this.$t('aice.llm_cache_service.host_pending')
      }
      return '-'
    },
    formatPorts (row) {
      const role = this.rowRole(row)
      if (role === 'coordinator') {
        return 'coordinator 8265'
      }
      const parts = ['ZMQ 5555', 'metrics 8001']
      if (this.data?.enable_p2p) {
        parts.push('P2P 5560')
      }
      return parts.join(', ')
    },
    async enrichLlmRowsWithCmpInfo (response) {
      const rows = response?.data?.data
      if (!Array.isArray(rows) || !rows.length) return
      const params = {
        scope: this.$store.getters.scope,
      }
      const patch = {}
      await Promise.all(
        rows.map(async (row) => {
          if (!row.cmp_id) return
          try {
            const { data } = await this.serverManager.get({ id: row.cmp_id, params })
            if (data) {
              patch[row.id] = { cmp_info: data }
            }
          } catch (e) {
            // 单行失败不影响列表
          }
        }),
      )
      if (this._isDestroyed) return
      if (Object.keys(patch).length) {
        this.list.updatesProperty(patch)
      }
    },
    handleOpenSidepage (row) {
      this.sidePageTriggerHandle(this, 'LlmSidePage', {
        id: row.id,
        resource: 'llms',
        getParams: () => ({
          scope: this.$store.getters.scope,
          details: true,
        }),
      }, {
        list: this.list,
      })
    },
    openWebConsole (data) {
      this.$openWebConsole(data)
    },
    async fetchConnectUrl (containerId) {
      const { data } = await new this.$Manager('webconsole', 'v1').objectRpc({
        methodname: 'DoContainerExec',
        params: {
          container_id: containerId,
        },
      })
      return Promise.resolve({
        ...data,
        extra_param_str: '&resource=containers',
      })
    },
  },
}
</script>
