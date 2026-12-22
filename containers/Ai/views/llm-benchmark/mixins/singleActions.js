import i18n from '@/locales'
import { isBenchmarkRunning, BENCHMARK_TERMINAL_STATES } from '../constants'
import { downloadBenchmarkArtifact, fetchBenchmarkLog } from '../utils/artifacts'
import { formatBenchmarkState } from '../utils/state'

function terminalArtifactValidate (state) {
  return state === 'completed' || state === 'stopped' || state === 'error'
}

function stateActionTooltip (vm, state, validate) {
  return validate ? null : i18n.t('cloudenv.text_368', [formatBenchmarkState(vm, state)])
}

export default {
  created () {
    this.singleActions = [
      {
        label: this.$t('aice.llm_benchmark.retest'),
        permission: 'llm_benchmarks_perform_retest',
        action: obj => this.handleRetest(obj),
        meta: obj => {
          const validate = BENCHMARK_TERMINAL_STATES.includes(obj.state)
          return {
            validate,
            tooltip: stateActionTooltip(this, obj.state, validate),
          }
        },
      },
      {
        label: this.$t('aice.llm_benchmark.stop'),
        permission: 'llm_benchmarks_perform_stop',
        action: obj => this.handleStop(obj),
        meta: obj => {
          const validate = isBenchmarkRunning(obj.state)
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
            permission: 'llm_benchmarks_get',
            action: () => this.handleViewLog(obj),
            meta: () => {
              const validate = terminalArtifactValidate(obj.state)
              return {
                validate,
                tooltip: stateActionTooltip(this, obj.state, validate),
              }
            },
          },
          {
            label: this.$t('aice.llm_benchmark.download_log'),
            permission: 'llm_benchmarks_get',
            action: () => downloadBenchmarkArtifact(this, obj.id, 'log'),
            meta: () => {
              const validate = terminalArtifactValidate(obj.state)
              return {
                validate,
                tooltip: stateActionTooltip(this, obj.state, validate),
              }
            },
          },
          {
            label: this.$t('aice.llm_benchmark.download_json'),
            permission: 'llm_benchmarks_get',
            action: () => downloadBenchmarkArtifact(this, obj.id, 'json'),
            meta: () => {
              const validate = terminalArtifactValidate(obj.state)
              return {
                validate,
                tooltip: stateActionTooltip(this, obj.state, validate),
              }
            },
          },
          {
            label: this.$t('aice.llm_benchmark.download_csv'),
            permission: 'llm_benchmarks_get',
            action: () => downloadBenchmarkArtifact(this, obj.id, 'csv'),
            meta: () => {
              const validate = terminalArtifactValidate(obj.state)
              return {
                validate,
                tooltip: stateActionTooltip(this, obj.state, validate),
              }
            },
          },
          {
            label: this.$t('table.action.delete'),
            permission: 'llm_benchmarks_delete',
            action: () => {
              this.createDialog('DeleteResDialog', {
                vm: this,
                data: [obj],
                columns: this.columns,
                title: this.$t('table.action.delete'),
                name: this.$t('aice.llm_benchmark'),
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
      this.createDialog('LlmBenchmarkStopDialog', {
        vm: this,
        data: [obj],
        columns: this.columns,
        onManager: this.onManager,
      })
    },
    handleRetest (obj) {
      this.createDialog('LlmBenchmarkRetestDialog', {
        vm: this,
        data: [obj],
        columns: this.columns,
        onManager: this.onManager,
      })
    },
    async handleViewLog (obj) {
      const content = await fetchBenchmarkLog(this, obj.id)
      this.createDialog('LlmBenchmarkLogDialog', {
        content,
        title: this.$t('common.view_logs'),
      })
    },
  },
}
