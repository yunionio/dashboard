<template>
  <div>
    <div class="ai-routing-detail-info">
      <detail
        :on-manager="onManager"
        :data="data"
        :base-info="baseInfo"
        :extra-info="extraInfo"
        resource="ai_routings" />
    </div>
  </div>
</template>

<script>
import { getDeploymentCategoriesTableColumn } from '@Ai/views/llm-deployment/utils/columns'
import { getEnabledTableColumn } from '@/utils/common/tableColumn'
import WindowsMixin from '@/mixins/windows'
import { getAiproxyResourceScope } from '@Ai/constants/aiproxyResources'
import { effectiveStatusMeta, strategyTypeOf } from '@Ai/utils/aiproxyFormat'
import { fetchAiModelBriefMap, formatAiModelBriefLabel } from '@Ai/utils/aiModelNames'

export default {
  name: 'AiRoutingDetail',
  mixins: [WindowsMixin],
  props: {
    data: { type: Object, required: true },
    onManager: { type: Function, required: true },
  },
  data () {
    return {
      decisionModelMap: {},
      metaSeq: 0,
    }
  },
  computed: {
    strategy () {
      return this.data.strategy || {}
    },
    strategyType () {
      return strategyTypeOf(this.data)
    },
    decisionModelId () {
      return this.strategy.model_id || ''
    },
    decisionModelLabel () {
      return formatAiModelBriefLabel(this.decisionModelMap[this.decisionModelId], this.decisionModelId)
    },
    baseInfo () {
      return [
        getEnabledTableColumn(),
        {
          field: 'effective_status',
          title: this.$t('aice.aiproxy.effective_status.title'),
          slots: {
            default: ({ row }) => {
              const meta = effectiveStatusMeta(row.effective_status)
              if (!meta) return [<span>-</span>]
              return [<a-tag color={meta.color}>{this.$t(meta.labelKey)}</a-tag>]
            },
          },
          formatter: ({ row }) => {
            const meta = effectiveStatusMeta(row.effective_status)
            return meta ? this.$t(meta.labelKey) : (row.effective_status || '-')
          },
        },
        {
          field: 'effective_reasons',
          title: this.$t('aice.aiproxy.routing_detail.effective_reasons'),
          slots: {
            default: ({ row }) => {
              const reasons = Array.isArray(row.effective_reasons) ? row.effective_reasons : []
              if (!reasons.length) return [<span>-</span>]
              return reasons.map(reason => (
                <a-tag color="orange" class="mb-1 mr-1">{this.effectiveReasonLabel(reason)}</a-tag>
              ))
            },
          },
          formatter: ({ row }) => (row.effective_reasons || []).map(reason => this.effectiveReasonLabel(reason)).join(', ') || '-',
        },
        getDeploymentCategoriesTableColumn(),
        { field: 'model_key', title: this.$t('aice.aiproxy.routing_detail.model_key') },
        {
          field: 'routing_models',
          title: this.$t('aice.aiproxy.routing_targets'),
          formatter: ({ row }) => {
            const models = Array.isArray(row.routing_models) ? row.routing_models : []
            const enabled = models.filter(item => item && item.enabled !== false).length
            return `${enabled} / ${models.length}`
          },
        },
      ]
    },
    extraInfo () {
      const strategyItems = [
        {
          field: 'strategy.type',
          title: this.$t('aice.aiproxy.strategy.type'),
          formatter: () => this.$t(`aice.aiproxy.strategy.type.${this.strategyType}`),
        },
        {
          field: 'strategy.model_id',
          title: this.$t('aice.aiproxy.strategy.model_id'),
          hidden: () => this.strategyType !== 'decision',
          slots: {
            default: () => {
              if (!this.decisionModelId) return [<span>-</span>]
              return [
                <side-page-trigger
                  permission="ai_models_get"
                  onTrigger={() => this.openDecisionModelSidepage(this.decisionModelId)}>
                  {this.decisionModelLabel}
                </side-page-trigger>,
              ]
            },
          },
          formatter: () => this.decisionModelLabel,
        },
        {
          field: 'strategy.preference',
          title: this.$t('aice.aiproxy.strategy.preference'),
          hidden: () => this.strategyType !== 'decision',
          formatter: () => this.preferenceLabel(this.strategy.preference || 'balanced'),
        },
        {
          field: 'strategy.timeout_seconds',
          title: this.$t('aice.aiproxy.strategy.timeout_seconds'),
          hidden: () => this.strategyType !== 'decision',
          formatter: () => this.strategy.timeout_seconds ? `${this.strategy.timeout_seconds}s` : '-',
        },
        {
          field: 'strategy.on_error',
          title: this.$t('aice.aiproxy.strategy.on_error'),
          hidden: () => this.strategyType !== 'decision',
          formatter: () => this.onErrorLabel,
        },
        {
          field: 'strategy.max_attempts',
          title: this.$t('aice.aiproxy.strategy.max_attempts'),
          formatter: () => this.strategy.max_attempts || 3,
        },
        {
          field: 'strategy.request_timeout_seconds',
          title: this.$t('aice.aiproxy.strategy.request_timeout_seconds'),
          formatter: () => this.strategy.request_timeout_seconds ? `${this.strategy.request_timeout_seconds}s` : '-',
        },
      ]
      const healthItems = [
        {
          field: 'strategy_consecutive_failures',
          title: this.$t('aice.aiproxy.strategy_health.consecutive_failures'),
          formatter: ({ row }) => row.strategy_consecutive_failures || 0,
        },
        {
          field: 'strategy_cooldown_until',
          title: this.$t('aice.aiproxy.strategy_health.cooldown_until'),
          slots: {
            default: ({ row }) => {
              const until = row.strategy_cooldown_until
              if (!until) return [<span>-</span>]
              return [
                <span class="mr-2">{this.formatTime(until)}</span>,
                <a-tag color={this.isCooldownActive(until) ? 'orange' : 'default'}>
                  {this.isCooldownActive(until) ? this.$t('aice.aiproxy.routing_detail.cooldown_active') : this.$t('aice.aiproxy.routing_detail.cooldown_inactive')}
                </a-tag>,
              ]
            },
          },
          formatter: ({ row }) => this.formatTime(row.strategy_cooldown_until),
        },
        {
          field: 'strategy_last_failure_at',
          title: this.$t('aice.aiproxy.strategy_health.last_failure_at'),
          formatter: ({ row }) => this.formatTime(row.strategy_last_failure_at),
        },
        {
          field: 'strategy_last_error',
          title: this.$t('aice.aiproxy.strategy_health.last_error'),
          formatter: ({ row }) => row.strategy_last_error || '-',
        },
      ]
      return [
        { title: this.$t('aice.aiproxy.routing_detail.strategy'), items: strategyItems },
        { title: this.$t('aice.aiproxy.routing_detail.strategy_health'), items: healthItems },
      ]
    },
    onErrorLabel () {
      const key = `aice.aiproxy.strategy.on_error.${this.strategy.on_error || 'priority'}`
      return this.$te(key) ? this.$t(key) : (this.strategy.on_error || '-')
    },
  },
  watch: {
    data: {
      deep: true,
      immediate: true,
      handler () {
        this.loadMeta()
      },
    },
  },
  methods: {
    async loadMeta () {
      const seq = ++this.metaSeq
      const modelId = this.decisionModelId
      if (!modelId) {
        this.decisionModelMap = {}
        return
      }
      const map = await fetchAiModelBriefMap([modelId], { vm: this })
      if (seq !== this.metaSeq || this._isDestroyed) return
      this.decisionModelMap = { ...this.decisionModelMap, ...map }
    },
    openDecisionModelSidepage (modelId) {
      if (!modelId) return
      this.sidePageTriggerHandle(this, 'AiModelSidePage', {
        id: modelId,
        resource: 'ai_models',
        getParams: () => ({
          scope: getAiproxyResourceScope('ai_models', this),
          details: true,
        }),
      })
    },
    formatTime (value) {
      return value ? this.$moment(value).format('YYYY-MM-DD HH:mm:ss') : '-'
    },
    isCooldownActive (value) {
      return !!value && new Date(value).getTime() > Date.now()
    },
    effectiveReasonLabel (reason) {
      const key = `aice.aiproxy.effective_reason.${reason}`
      return this.$te(key) ? this.$t(key) : reason
    },
    preferenceLabel (pref) {
      const key = `aice.aiproxy.strategy.preference.${pref || 'balanced'}`
      return this.$te(key) ? this.$t(key) : (pref || '-')
    },
  },
}
</script>

<style lang="less" scoped>
.ai-routing-detail-info {
  display: flow-root;
}
</style>
