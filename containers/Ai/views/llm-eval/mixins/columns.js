import {
  getNameDescriptionTableColumn,
  getTimeTableColumn,
} from '@/utils/common/tableColumn'
import {
  EVAL_TERMINAL_STATES,
  aggregateCapabilityScores,
  formatScoreRatio,
  getEvalDataset,
  getEvalReportDatasets,
  parseEvalDatasetList,
  formatEvalModeLabel,
} from '../constants'
import { renderEvalState } from '../utils/state'

export default {
  created () {
    this.columns = [
      getNameDescriptionTableColumn({
        onManager: this.onManager,
        hideField: true,
        slotCallback: row => (
          <side-page-trigger onTrigger={() => this.handleOpenSidepage(row)}>{row.name}</side-page-trigger>
        ),
      }),
      {
        field: 'llm_deployment_id',
        title: this.$t('aice.llm_eval.deployment'),
        minWidth: 140,
        formatter: ({ row }) => row.llm_deployment || row.llm_deployment_id || '-',
      },
      {
        field: 'model',
        title: this.$t('aice.llm_eval.model'),
        minWidth: 120,
        formatter: ({ row }) => row.model || '-',
      },
      {
        field: 'datasets',
        title: this.$t('aice.llm_eval.datasets'),
        minWidth: 220,
        slots: {
          default: ({ row }) => [this.renderDatasetTags(row)],
        },
      },
      {
        field: 'limit',
        title: this.$t('aice.llm_eval.create.mode'),
        width: 120,
        formatter: ({ row }) => this.formatEvalMode(row.limit),
      },
      {
        field: 'state',
        title: this.$t('common.status'),
        width: 110,
        slots: {
          default: ({ row }) => [renderEvalState(this.$createElement, this, row.state)],
        },
      },
      {
        field: 'average_score',
        title: this.$t('aice.llm_eval.average_score'),
        minWidth: 200,
        slots: {
          default: ({ row }) => [this.renderScoreSummary(row)],
        },
      },
      {
        field: 'extraction_failure_rate',
        title: this.$t('aice.llm_eval.extraction_failure_rate'),
        width: 130,
        slots: {
          default: ({ row }) => {
            const text = formatScoreRatio(row.extraction_failure_rate)
            const rate = Number(row.extraction_failure_rate)
            if (!Number.isNaN(rate) && rate >= 0.2) {
              return [<span class="text-warning">{text}</span>]
            }
            return [text]
          },
        },
      },
      {
        field: 'sample_total',
        title: this.$t('aice.llm_eval.sample_total'),
        width: 90,
      },
      {
        field: 'scored_total',
        title: this.$t('aice.llm_eval.scored_total'),
        width: 90,
      },
      getTimeTableColumn(),
    ]
  },
  methods: {
    handleOpenSidepage (row) {
      this.sidePageTriggerHandle(this, 'LlmEvalSidePage', {
        id: row.id,
        resource: 'llm_eval_tasks',
        steadyStatus: { state: EVAL_TERMINAL_STATES },
        getParams: this.getParam,
      }, { list: this.list })
    },
    datasetLabel (id) {
      return this.$te(`aice.llm_eval.dataset.${id}`)
        ? this.$t(`aice.llm_eval.dataset.${id}`)
        : id
    },
    capabilityLabel (capability) {
      const key = `aice.llm_eval.capability.${capability}`
      return this.$te(key) ? this.$t(key) : capability
    },
    formatEvalMode (limit) {
      return formatEvalModeLabel(limit, this.$t.bind(this), this.$te.bind(this))
    },
    renderDatasetTags (row) {
      const ids = parseEvalDatasetList(row.datasets)
      if (!ids.length) return '-'
      const h = this.$createElement
      const maxShow = 4
      const shown = ids.slice(0, maxShow)
      const rest = ids.length - shown.length
      const tags = shown.map((id) => {
        const meta = getEvalDataset(id)
        const title = meta
          ? `${this.datasetLabel(id)} (${this.capabilityLabel(meta.capability)})`
          : this.datasetLabel(id)
        return h('a-tag', {
          key: id,
          class: 'mb-1',
          attrs: { title },
        }, this.datasetLabel(id))
      })
      if (rest > 0) {
        tags.push(h('a-tag', {
          key: 'more',
          class: 'mb-1',
          attrs: { title: ids.slice(maxShow).map(id => this.datasetLabel(id)).join(', ') },
        }, `+${rest}`))
      }
      return h('div', { class: 'llm-eval-dataset-tags' }, tags)
    },
    renderScoreSummary (row) {
      const h = this.$createElement
      const reportDatasets = getEvalReportDatasets(row)
      const hasReport = reportDatasets.length > 0
      const completed = row.state === 'completed' || hasReport
      if (!completed) return '-'

      const avgText = formatScoreRatio(row.average_score)
      const caps = aggregateCapabilityScores(reportDatasets)
      if (!caps.length) {
        return h('div', [
          h('div', { class: 'llm-eval-score-avg' }, avgText),
        ])
      }
      return h('div', { class: 'llm-eval-score-summary' }, [
        h('div', { class: 'llm-eval-score-avg' }, avgText),
        h('div', { class: 'llm-eval-score-caps' }, caps.map(item => h('a-tag', {
          key: item.capability,
          class: 'mb-1',
          props: { color: 'blue' },
          attrs: {
            title: `${this.capabilityLabel(item.capability)} · ${item.stars}★`,
          },
        }, `${this.capabilityShortLabel(item.capability)} ${item.percent.toFixed(1)}%`))),
      ])
    },
    capabilityShortLabel (capability) {
      const map = {
        knowledge: this.$t('aice.llm_eval.capability_short.knowledge'),
        examination: this.$t('aice.llm_eval.capability_short.examination'),
        reasoning: this.$t('aice.llm_eval.capability_short.reasoning'),
        language: this.$t('aice.llm_eval.capability_short.language'),
        understanding: this.$t('aice.llm_eval.capability_short.understanding'),
      }
      return map[capability] || this.capabilityLabel(capability)
    },
  },
}
