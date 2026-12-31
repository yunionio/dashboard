<template>
  <div class="route-strategy-fields">
    <a-form-model-item :label="$t('aice.aiproxy.strategy.type')">
      <a-radio-group :value="value.type" @change="onTypeChange">
        <a-radio-button value="priority">{{ $t('aice.aiproxy.strategy.type.priority') }}</a-radio-button>
        <a-radio-button value="decision">{{ $t('aice.aiproxy.strategy.type.decision') }}</a-radio-button>
      </a-radio-group>
      <template slot="extra">
        <span class="text-color-help">{{ typeHint }}</span>
      </template>
    </a-form-model-item>
    <template v-if="isDecision">
      <a-form-model-item :label="$t('aice.aiproxy.strategy.model_id')" required>
        <a-select
          :value="value.model_id"
          show-search
          allow-clear
          option-filter-prop="label"
          :loading="loadingModels"
          :options="modelOptions"
          :placeholder="$t('aice.aiproxy.strategy.model_placeholder')"
          style="width: 100%"
          @change="v => patch({ model_id: v || '' })" />
        <template slot="extra">
          <span v-if="conflict" class="text-color-danger">{{ $t('aice.aiproxy.strategy_decision_model_conflict') }}</span>
          <span v-else class="text-color-help">{{ $t('aice.aiproxy.strategy.model_hint') }}</span>
        </template>
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.strategy.preference')">
        <a-select :value="value.preference || 'balanced'" :options="preferenceOptions" style="width: 100%" @change="v => patch({ preference: v })" />
        <template slot="extra">
          <span class="text-color-help">{{ $t('aice.aiproxy.strategy.preference_hint') }}</span>
        </template>
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.strategy.timeout_seconds')">
        <a-input-number :value="value.timeout_seconds" :min="1" :max="30" style="width: 100%" @change="v => patch({ timeout_seconds: v || 1 })" />
        <template slot="extra">
          <span class="text-color-help">{{ $t('aice.aiproxy.strategy.timeout_hint') }}</span>
        </template>
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.strategy.on_error')">
        <a-select :value="value.on_error || 'priority'" :options="onErrorOptions" style="width: 100%" @change="v => patch({ on_error: v })" />
        <template slot="extra">
          <span class="text-color-help">{{ onErrorHint }}</span>
        </template>
      </a-form-model-item>
    </template>
    <a-form-model-item :label="$t('aice.aiproxy.strategy.max_attempts')">
      <a-input-number :value="value.max_attempts" :min="1" :max="8" style="width: 100%" @change="v => patch({ max_attempts: v || 1 })" />
      <template slot="extra">
        <span class="text-color-help">{{ $t('aice.aiproxy.strategy.max_attempts_hint') }}</span>
      </template>
    </a-form-model-item>
    <a-form-model-item :label="$t('aice.aiproxy.strategy.request_timeout_seconds')">
      <a-input-number :value="value.request_timeout_seconds" :min="0" :max="3600" style="width: 100%" @change="v => patch({ request_timeout_seconds: v || 0 })" />
      <template slot="extra">
        <span class="text-color-help">{{ $t('aice.aiproxy.strategy.request_timeout_hint') }}</span>
      </template>
    </a-form-model-item>
  </div>
</template>

<script>
import { Manager } from '@/utils/manager'
import {
  getAiproxyProjectScopedParams,
  getAiproxyResourceProjectId,
} from '@Ai/constants/aiproxyResources'

export default {
  name: 'AiRouteStrategyFields',
  props: {
    value: {
      type: Object,
      required: true,
    },
    targetModelIds: {
      type: Array,
      default: () => [],
    },
    models: {
      type: Array,
      default: null,
    },
    projectId: {
      type: String,
      default: '',
    },
  },
  data () {
    return {
      loadingModels: false,
      modelOptions: [],
    }
  },
  computed: {
    isDecision () {
      return this.value.type === 'decision'
    },
    typeHint () {
      return this.isDecision
        ? this.$t('aice.aiproxy.strategy.type.decision_hint')
        : this.$t('aice.aiproxy.strategy.type.priority_hint')
    },
    preferenceOptions () {
      return [
        { value: 'balanced', label: this.$t('aice.aiproxy.strategy.preference.balanced') },
        { value: 'capability', label: this.$t('aice.aiproxy.strategy.preference.capability') },
        { value: 'cost', label: this.$t('aice.aiproxy.strategy.preference.cost') },
      ]
    },
    onErrorOptions () {
      return [
        { value: 'priority', label: this.$t('aice.aiproxy.strategy.on_error.priority') },
        { value: 'fail', label: this.$t('aice.aiproxy.strategy.on_error.fail') },
      ]
    },
    onErrorHint () {
      return this.value.on_error === 'fail'
        ? this.$t('aice.aiproxy.strategy.on_error.fail_hint')
        : this.$t('aice.aiproxy.strategy.on_error.priority_hint')
    },
    conflict () {
      const modelId = String(this.value.model_id || '').trim()
      if (!this.isDecision || !modelId) return false
      return (this.targetModelIds || []).includes(modelId)
    },
  },
  watch: {
    models: {
      deep: true,
      handler (val) {
        if (Array.isArray(val)) this.loadModels()
      },
    },
  },
  created () {
    this.loadModels()
  },
  methods: {
    patch (partial) {
      this.$emit('input', { ...this.value, ...partial })
    },
    onTypeChange (e) {
      this.patch({ type: e.target.value })
    },
    buildModelOptions (rows) {
      const options = (rows || [])
        .filter(row => row && row.id && row.enabled !== false && row.available !== false)
        .map(row => ({
          value: row.id,
          label: [
            row.model_key || row.name || row.id,
            row.ai_provider_name || row.providerName,
          ].filter(Boolean).join(' · '),
        }))
      const current = String(this.value.model_id || '').trim()
      if (current && !options.some(opt => opt.value === current)) {
        options.unshift({ value: current, label: current })
      }
      return options
    },
    async loadModels () {
      if (Array.isArray(this.models)) {
        this.modelOptions = this.buildModelOptions(this.models)
        return
      }
      this.loadingModels = true
      try {
        const params = getAiproxyProjectScopedParams(this, 'ai_models', {
          limit: 300,
          details: true,
        }, this.projectId)
        const projectId = String(this.projectId || (params.project_ids && params.project_ids[0]) || '').trim()
        if (!projectId) {
          this.modelOptions = []
          return
        }
        const res = await new Manager('ai_models').list({ params })
        const body = (res && res.data) || {}
        const rows = (Array.isArray(body) ? body : (body.data || body.ai_models || []))
          .filter(row => row && (!getAiproxyResourceProjectId(row) || getAiproxyResourceProjectId(row) === projectId))
        this.modelOptions = this.buildModelOptions(rows)
      } catch (e) {
        this.modelOptions = this.value.model_id ? [{ value: this.value.model_id, label: this.value.model_id }] : []
      } finally {
        this.loadingModels = false
      }
    },
  },
}
</script>
