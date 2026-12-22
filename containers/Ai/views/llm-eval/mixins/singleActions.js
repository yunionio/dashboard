import i18n from '@/locales'
import { isEvalRunning, EVAL_TERMINAL_STATES } from '../constants'
import { downloadEvalArtifact, fetchEvalLog } from '../utils/artifacts'
import { formatEvalState } from '../utils/state'

function stateActionTooltip (vm, state, validate) {
  return validate ? null : i18n.t('cloudenv.text_368', [formatEvalState(vm, state)])
}

export default {
  created () {
    this.singleActions = [
      {
        label: this.$t('aice.llm_eval.retry'),
        permission: 'llm_eval_tasks_perform_retry',
        action: obj => this.handleRetry(obj),
        meta: obj => {
          const validate = EVAL_TERMINAL_STATES.includes(obj.state)
          return {
            validate,
            tooltip: stateActionTooltip(this, obj.state, validate),
          }
        },
      },
      {
        label: this.$t('aice.llm_eval.stop'),
        permission: 'llm_eval_tasks_perform_stop',
        action: obj => this.handleStop(obj),
        meta: obj => {
          const validate = isEvalRunning(obj.state)
          return {
            validate,
            tooltip: stateActionTooltip(this, obj.state, validate),
          }
        },
      },
      {
        label: this.$t('common.more'),
        actions: obj => [
          {
            label: this.$t('common.view_logs'),
            permission: 'llm_eval_tasks_get',
            action: () => this.handleViewLog(obj),
            meta: () => {
              const validate = EVAL_TERMINAL_STATES.includes(obj.state)
              return {
                validate,
                tooltip: stateActionTooltip(this, obj.state, validate),
              }
            },
          },
          {
            label: this.$t('aice.llm_eval.download_log'),
            permission: 'llm_eval_tasks_get',
            action: () => this.handleDownloadLog(obj),
            meta: () => {
              const validate = EVAL_TERMINAL_STATES.includes(obj.state)
              return {
                validate,
                tooltip: stateActionTooltip(this, obj.state, validate),
              }
            },
          },
          {
            label: this.$t('aice.llm_eval.edit_timeout'),
            permission: 'llm_eval_tasks_update',
            action: () => this.handleEditTimeout(obj),
            meta: () => {
              const validate = EVAL_TERMINAL_STATES.includes(obj.state)
              return {
                validate,
                tooltip: stateActionTooltip(this, obj.state, validate),
              }
            },
          },
          {
            label: this.$t('table.action.delete'),
            permission: 'llm_eval_tasks_delete',
            action: () => {
              this.createDialog('DeleteResDialog', {
                vm: this,
                data: [obj],
                columns: this.columns,
                title: this.$t('table.action.delete'),
                name: this.$t('aice.llm_eval'),
                onManager: this.onManager,
              })
            },
            meta: () => this.$getDeleteResult(obj),
          },
        ],
      },
    ]
  },
  methods: {
    handleStop (obj) {
      this.createDialog('LlmEvalStopDialog', {
        vm: this,
        data: [obj],
        columns: this.columns,
        onManager: this.onManager,
      })
    },
    handleRetry (obj) {
      this.createDialog('LlmEvalRetryDialog', {
        vm: this,
        data: [obj],
        columns: this.columns,
        onManager: this.onManager,
      })
    },
    async handleViewLog (obj) {
      try {
        const content = await fetchEvalLog(this, obj.id)
        this.createDialog('LlmEvalLogDialog', {
          content,
          title: this.$t('common.view_logs'),
        })
      } catch (e) {
        // fetchEvalLog already toasts; keep the more-menu action from rejecting quietly
      }
    },
    async handleDownloadLog (obj) {
      try {
        await downloadEvalArtifact(this, obj.id, 'log')
      } catch (e) {
        // downloadEvalArtifact already toasts
      }
    },
    handleEditTimeout (obj) {
      this.createDialog('LlmEvalTimeoutDialog', {
        vm: this,
        data: [obj],
        columns: this.columns,
        onManager: this.onManager,
      })
    },
  },
}
