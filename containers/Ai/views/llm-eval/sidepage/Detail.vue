<template>
  <detail
    :on-manager="onManager"
    :data="data"
    :base-info="baseInfo"
    :extra-info="extraInfo"
    resource="llm_eval_tasks" />
</template>

<script>
import WindowsMixin from '@/mixins/windows'
import CapabilityOverview from '../components/CapabilityOverview'
import { formatEvalModeLabel, formatEvalTimeoutLabel, formatScoreRatio, getEvalDataset, hasCapabilityRadar } from '../constants'
import { renderEvalState } from '../utils/state'

export default {
  name: 'LlmEvalDetail',
  components: {
    // Used from JSX slot in extraInfo (not referenced in <template>).
    CapabilityOverview, // eslint-disable-line vue/no-unused-components
  },
  mixins: [WindowsMixin],
  props: {
    data: {
      type: Object,
      required: true,
    },
    onManager: {
      type: Function,
      required: true,
    },
  },
  data () {
    return {
      runnerServerName: '',
    }
  },
  computed: {
    capabilityDatasets () {
      const report = this.data.report || {}
      return Array.isArray(report.datasets) ? report.datasets : []
    },
    showCapabilityOverview () {
      return hasCapabilityRadar(this.capabilityDatasets)
    },
    baseInfo () {
      const runnerServerName = this.runnerServerName
      return [
        {
          field: 'state',
          title: this.$t('common.status'),
          slots: {
            default: ({ row }) => [renderEvalState(this.$createElement, this, row.state)],
          },
        },
        {
          field: 'llm_deployment_id',
          title: this.$t('aice.llm_eval.deployment'),
          formatter: ({ row }) => row.llm_deployment || row.llm_deployment_id || '-',
        },
        {
          field: 'model',
          title: this.$t('aice.llm_eval.model'),
          formatter: ({ row }) => row.model || '-',
        },
        {
          field: 'target_url',
          title: this.$t('aice.llm_eval.target_url'),
          formatter: ({ row }) => row.target_url || '-',
        },
        {
          field: 'backend',
          title: 'backend',
          formatter: ({ row }) => row.backend || 'evalscope',
        },
        {
          field: 'runner_server_id',
          title: this.$t('aice.llm_eval.runner_server'),
          slots: {
            default: ({ row }) => {
              if (!row.runner_server_id) return '-'
              const label = runnerServerName || row.runner_server_id
              return [
                <side-page-trigger permission="servers_get" name="VmContainerInstanceSidePage" id={row.runner_server_id} vm={this}>{label}</side-page-trigger>,
              ]
            },
          },
        },
        {
          field: 'message',
          title: this.$t('aice.llm_eval.message'),
          formatter: ({ row }) => row.message || '-',
        },
      ]
    },
    resultAndParamItems () {
      return [
        {
          field: 'average_score',
          title: this.$t('aice.llm_eval.average_score'),
          formatter: ({ row }) => formatScoreRatio(row.average_score),
        },
        {
          field: 'extraction_failure_rate',
          title: this.$t('aice.llm_eval.extraction_failure_rate'),
          formatter: ({ row }) => formatScoreRatio(row.extraction_failure_rate),
        },
        {
          field: 'duration_seconds',
          title: this.$t('aice.llm_eval.duration'),
          formatter: ({ row }) => this.formatDurationSeconds(row.duration_seconds, row),
        },
        {
          field: 'avg_latency_seconds',
          title: this.$t('aice.llm_eval.avg_latency'),
          formatter: ({ row }) => this.formatAvgLatency(row.avg_latency_seconds),
        },
        {
          field: 'sample_total',
          title: this.$t('aice.llm_eval.sample_total'),
        },
        {
          field: 'scored_total',
          title: this.$t('aice.llm_eval.scored_total'),
        },
        {
          field: 'status_failed',
          title: this.$t('aice.llm_eval.status_failed'),
        },
        {
          field: 'datasets',
          title: this.$t('aice.llm_eval.datasets'),
          formatter: ({ row }) => this.formatDatasets(row.datasets),
        },
        {
          field: 'limit',
          title: this.$t('aice.llm_eval.create.mode'),
          formatter: ({ row }) => this.formatEvalMode(row.limit),
        },
        {
          field: 'max_duration_seconds',
          title: this.$t('aice.llm_eval.max_duration_seconds'),
          formatter: ({ row }) => this.formatEvalTimeout(row.max_duration_seconds),
        },
        {
          field: 'seed',
          title: this.$t('aice.llm_eval.seed'),
        },
        {
          field: 'eval_batch_size',
          title: this.$t('aice.llm_eval.eval_batch_size'),
        },
        {
          field: 'few_shot_num',
          title: this.$t('aice.llm_eval.few_shot_num'),
        },
        {
          field: 'repeats',
          title: this.$t('aice.llm_eval.repeats'),
        },
      ]
    },
    extraInfo () {
      const sections = []
      if (this.showCapabilityOverview) {
        sections.push({
          title: this.$t('aice.llm_eval.capability_overview'),
          items: [
            {
              field: 'capability_overview',
              title: '',
              slots: {
                default: () => [
                  <div class="llm-eval-capability-wrap">
                    <capability-overview datasets={this.capabilityDatasets} />
                  </div>,
                ],
              },
            },
          ],
        })
      }
      sections.push({
        title: this.$t('aice.llm_eval.results_and_params'),
        items: this.resultAndParamItems,
      })
      return sections
    },
  },
  watch: {
    'data.runner_server_id': {
      immediate: true,
      handler (id) {
        this.loadRunnerName(id)
      },
    },
  },
  methods: {
    formatDurationSeconds (seconds, row) {
      let secs = Number(seconds)
      if (Number.isNaN(secs) || secs <= 0) {
        // Fallback for in-progress / legacy rows that only have started_at.
        if (row?.started_at) {
          const start = this.$moment(row.started_at)
          const end = row.finished_at ? this.$moment(row.finished_at) : this.$moment()
          if (start.isValid() && end.isValid()) {
            secs = Math.max(0, parseInt(end.diff(start) / 1000, 10))
          }
        }
      }
      if (Number.isNaN(secs) || secs <= 0) return '-'
      if (secs < 1) return `< 1${this.$t('common.second_unit')}`
      const h = parseInt(secs / 3600, 10)
      const m = parseInt((secs % 3600) / 60, 10)
      const s = secs % 60
      return `${h ? `${h}${this.$t('common.hour_unit')} ` : ''}${m ? `${m}${this.$t('common.minute_unit')} ` : ''}${s}${this.$t('common.second_unit')}`
    },
    formatAvgLatency (seconds) {
      const val = Number(seconds)
      if (Number.isNaN(val) || val <= 0) return '-'
      if (val < 1) return `${(val * 1000).toFixed(0)} ms`
      return `${val.toFixed(2)} s`
    },
    formatEvalMode (limit) {
      return formatEvalModeLabel(limit, this.$t.bind(this), this.$te.bind(this))
    },
    formatEvalTimeout (seconds) {
      return formatEvalTimeoutLabel(seconds, this.$t.bind(this), this.$te.bind(this))
    },
    formatDatasets (raw) {
      let list = []
      if (Array.isArray(raw)) {
        list = raw
      } else if (raw) {
        try {
          const parsed = JSON.parse(raw)
          list = Array.isArray(parsed) ? parsed : [String(raw)]
        } catch (e) {
          list = [String(raw)]
        }
      }
      if (!list.length) return '-'
      return list.map((id) => {
        const meta = getEvalDataset(id)
        const name = this.$te(`aice.llm_eval.dataset.${id}`)
          ? this.$t(`aice.llm_eval.dataset.${id}`)
          : id
        if (!meta) return name
        const capability = this.$t(`aice.llm_eval.capability.${meta.capability}`)
        return `${name} (${capability})`
      }).join(', ')
    },
    async loadRunnerName (id) {
      this.runnerServerName = ''
      if (!id) return
      try {
        const { data } = await new this.$Manager('servers', 'v2').get({ id })
        this.runnerServerName = data?.name || ''
      } catch (e) {
        this.runnerServerName = ''
      }
    },
  },
}
</script>

<style scoped>
.llm-eval-capability-wrap {
  margin-left: 0;
  max-width: 720px;
}
</style>

<style>
/* detail-item-value defaults to margin-left:140px; keep capability block flush left */
.detail-right .detail-item-value.ml-0 {
  margin-left: 0 !important;
}
</style>
