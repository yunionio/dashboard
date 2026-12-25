<template>
  <div class="p-3">
    <a-alert type="info" show-icon class="mb-3" :message="$t('aice.aiproxy.route_test.hint')" />
    <a-form-model :label-col="{ span: 3 }" :wrapper-col="{ span: 19 }">
      <a-form-model-item :label="$t('aice.aiproxy.route_test.prompt')">
        <a-textarea v-model="form.prompt" :rows="3" :placeholder="$t('aice.aiproxy.route_test.prompt_placeholder')" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.route_test.max_tokens')">
        <a-input-number v-model="form.max_tokens" :min="1" :max="1024" />
      </a-form-model-item>
    </a-form-model>
    <div class="mb-3">
      <a-button type="primary" :loading="loading" @click="runTest">{{ $t('aice.aiproxy.route_test.run') }}</a-button>
    </div>
    <a-alert v-if="errorMessage" type="error" show-icon :message="errorMessage" class="mb-3" />
    <template v-if="result">
      <a-alert
        :type="result.ok ? 'success' : 'error'"
        show-icon
        class="mb-3"
        :message="result.ok ? $t('aice.aiproxy.route_test.success') : (result.error || $t('aice.aiproxy.route_test.failed'))" />
      <a-descriptions :column="2" size="small" bordered>
        <a-descriptions-item :label="$t('aice.aiproxy.observability.status')">
          <a-tag :color="result.ok ? 'green' : 'red'">{{ result.ok ? $t('aice.aiproxy.route_test.ok') : $t('aice.aiproxy.route_test.fail') }}</a-tag>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.last_status_code')">{{ result.http_status || '-' }}</a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.observability.latency')">{{ result.latency_ms != null ? `${result.latency_ms}ms` : '-' }}</a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.request_id')">
          <copy v-if="result.request_id" :message="result.request_id" class="mr-1" />
          <span>{{ result.request_id || '-' }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.preview.selected_target')">
          <copy v-if="result.target_id" :message="result.target_id" class="mr-1" />
          <span>{{ targetLabel || '-' }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.model')">
          <copy v-if="result.model_id" :message="result.model_id" class="mr-1" />
          <span>{{ modelLabel || '-' }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.provider')">
          <copy v-if="result.provider_id" :message="result.provider_id" class="mr-1" />
          <span>{{ providerLabel || '-' }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.observability.tokens')">{{ result.input_tokens || 0 }} / {{ result.output_tokens || 0 }}</a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.observability.cost')">{{ formatMicros(result.cost_micro, result.currency || '') }}</a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.route_test.is_test')">{{ $t('aice.aiproxy.route_test.is_test_value') }}</a-descriptions-item>
      </a-descriptions>
      <template v-if="result.content">
        <a-divider orientation="left">{{ $t('aice.aiproxy.route_test.content') }}</a-divider>
        <pre class="test-content">{{ result.content }}</pre>
      </template>
    </template>
  </div>
</template>

<script>
import { Manager } from '@/utils/manager'
import {
  extractAiproxyError,
  formatMicros,
  parseJsonSafe,
  unwrapAiproxyActionData,
} from '@Ai/utils/aiproxyFormat'
import { buildRouteTestPayload } from '@Ai/utils/aiproxyRoutingStrategy'
import { fetchRoutingModelsForRouting } from '@Ai/utils/aiProviderKind'
import { fetchAiModelBriefMap } from '@Ai/utils/aiModelNames'
import { fetchAiProviderMetaMap } from '@Ai/utils/aiProviderNames'

export default {
  name: 'AiRoutingTest',
  props: {
    resId: { type: String, default: '' },
    data: { type: Object, required: true },
  },
  data () {
    return {
      loading: false,
      errorMessage: '',
      result: null,
      targetLabel: '',
      modelLabel: '',
      providerLabel: '',
      form: {
        prompt: 'ping',
        max_tokens: 1,
      },
    }
  },
  methods: {
    formatMicros,
    async loadResultMeta (result) {
      this.targetLabel = result.target_id || ''
      this.modelLabel = result.model_id || ''
      this.providerLabel = result.provider_id || ''
      let routeModels = []
      try {
        if (this.resId) routeModels = await fetchRoutingModelsForRouting(this.resId, this)
      } catch (e) {
        routeModels = []
      }
      const targetRow = (routeModels || []).find(item => item.id === result.target_id)
      const modelIds = [result.model_id, targetRow?.ai_model_id].filter(Boolean)
      const modelMap = await fetchAiModelBriefMap(modelIds, { vm: this })
      const resultModel = modelMap[result.model_id]
      if (resultModel) {
        this.modelLabel = `${resultModel.model_key || resultModel.name || result.model_id} (${result.model_id})`
      }
      if (targetRow) {
        const targetModel = modelMap[targetRow.ai_model_id]
        const label = targetModel ? (targetModel.model_key || targetModel.name || targetRow.ai_model_id) : (targetRow.ai_model_id || '-')
        this.targetLabel = result.target_id ? `${label} (${result.target_id})` : label
      }
      const providerIds = [result.provider_id, resultModel?.providerId].filter(Boolean)
      const providerMeta = await fetchAiProviderMetaMap(providerIds, { vm: this })
      const provider = providerMeta[result.provider_id] || providerMeta[resultModel?.providerId]
      if (provider) {
        const name = provider.name || provider.provider_key || result.provider_id
        const key = provider.provider_key && provider.provider_key !== name ? ` (${provider.provider_key})` : ''
        this.providerLabel = `${name}${key}`
      }
    },
    async runTest () {
      if (!this.resId) return
      this.loading = true
      this.errorMessage = ''
      try {
        const res = await new Manager('ai_routings').performAction({
          id: this.resId,
          action: 'test',
          data: buildRouteTestPayload(this.form),
          timeout: 65000,
        })
        const payload = unwrapAiproxyActionData(res, 'ai_routing')
        this.result = parseJsonSafe(payload) || payload || null
        if (this.result) this.loadResultMeta(this.result)
      } catch (e) {
        this.result = null
        this.errorMessage = extractAiproxyError(e) || this.$t('common.error')
      } finally {
        this.loading = false
      }
    },
  },
}
</script>

<style lang="less" scoped>
.test-content {
  white-space: pre-wrap;
  word-break: break-word;
  padding: 8px;
  background: #f5f5f5;
  border-radius: 4px;
  max-height: 280px;
  overflow-y: auto;
}
</style>
