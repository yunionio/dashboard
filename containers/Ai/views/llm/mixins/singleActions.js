import { parseLlmRoute } from '@Ai/utils/llmRouteContext'

export default {
  created () {
    this.singleActions = [
      // 同步状态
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
      {
        label: this.$t('compute.text_352'),
        actions: obj => {
          return [
            {
              label: this.$t('aice.llm_spec_update'),
              permission: 'llms_update',
              action: (row) => {
                this.createDialog('LlmUpdateSpecDialog', {
                  data: [row],
                  onManager: this.onManager,
                  refresh: this.refresh,
                })
              },
              meta: (row) => {
                const ret = {
                  validate: (row.llm_type || '').toLowerCase() === 'openclaw',
                  tooltip: null,
                }
                return ret
              },
            },
            {
              label: this.$t('aice.llm_update_config'),
              permission: 'llms_update',
              action: (row) => {
                this.createDialog('LlmUpdateConfigDialog', {
                  data: [row],
                  onManager: this.onManager,
                  refresh: this.refresh,
                })
              },
              meta: (row) => {
                return {
                  validate: ['ollama', 'vllm', 'comfyui'].includes((row.llm_type || '').toLowerCase()),
                  tooltip: null,
                }
              },
            },
            // 开机
            {
              label: this.$t('compute.text_272'),
              permission: 'llms_perform_start',
              action: (obj) => {
                this.createDialog('LlmBatchConfirmDialog', {
                  data: [obj],
                  columns: this.columns,
                  onManager: this.onManager,
                  action: 'start',
                  actionText: this.$t('compute.text_272'),
                  steadyStatus: 'running',
                })
              },
              meta: (obj) => {
                const ret = {
                  validate: (obj.status === 'ready'),
                  tooltip: null,
                }
                return ret
              },
              // hidden: () => this.$isScopedPolicyMenuHidden('vminstance_hidden_menus.server_perform_start'),
            },
            {
              label: this.$t('aice.install_instant_model'),
              action: (obj) => {
                this.createDialog('LlmQuickModelDialog', {
                  data: [obj],
                  columns: this.columns,
                  onManager: this.onManager,
                  actionText: this.$t('aice.install_instant_model'),
                })
              },
              meta: (obj) => {
                const ret = {
                  validate: (obj.status === 'running'),
                  tooltip: null,
                }
                return ret
              },
              hidden: () => this.isApplyType,
            },
            // 重启
            {
              label: this.$t('aice.action.restart'),
              permission: 'llms_perform_restart',
              action: (obj) => {
                this.createDialog('LlmBatchConfirmDialog', {
                  data: [obj],
                  columns: this.columns,
                  onManager: this.onManager,
                  action: 'restart',
                  actionText: this.$t('aice.action.restart'),
                  steadyStatus: 'running',
                })
              },
              meta: (obj) => {
                const ret = {
                  validate: ['running', 'stop_fail', 'ready'].includes(obj.status),
                  tooltip: null,
                }
                return ret
              },
            },
            // 更改项目
            {
              label: this.$t('compute.perform_change_owner', [this.$t('dictionary.project')]),
              permission: 'llms_perform_public',
              action: (obj) => {
                this.createDialog('ChangeOwenrDialog', {
                  data: [obj],
                  columns: this.columns,
                  onManager: this.onManager,
                  refresh: this.refresh,
                  resource: 'llms',
                })
              },
            },
            // 关机
            {
              label: this.$t('compute.text_273'),
              permission: 'llms_perform_stop',
              action: (obj) => {
                this.createDialog('LlmBatchConfirmDialog', {
                  data: [obj],
                  columns: this.columns,
                  onManager: this.onManager,
                  action: 'stop',
                  actionText: this.$t('compute.text_273'),
                  steadyStatus: 'ready',
                })
              },
              meta: (obj) => {
                const ret = {
                  validate: (obj.status === 'running'),
                  tooltip: null,
                }
                return ret
              },
              hidden: () => this.$isScopedPolicyMenuHidden('vminstance_hidden_menus.phone_perform_stop'),
            },
            // 删除
            {
              label: this.$t('table.action.delete'),
              permission: 'llms_delete',
              action: (obj) => {
                this.createDialog('DeleteResDialog', {
                  vm: this,
                  data: [obj],
                  columns: this.columns,
                  title: this.$t('table.action.delete'),
                  name: this.$t('aice.llm'),
                  onManager: this.onManager,
                })
              },
              meta: obj => this.$getDeleteResult(obj),
            },
          ]
        },
      },
    ]
  },
  computed: {
    llmRouteCtx () {
      return parseLlmRoute(this.$route.path)
    },
    isApplyType () {
      return this.llmRouteCtx.isApplyType
    },
    isDesktopType () {
      return this.llmRouteCtx.isDesktopType
    },
  },
  methods: {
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
        // instance_name 用后端 connect_params 完整值（如 guest/container），勿用短名覆盖
        extra_param_str: '&resource=containers',
      })
    },
  },
}
