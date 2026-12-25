<template>
  <div class="p-3">
    <a-alert type="info" show-icon class="mb-3" :message="$t('aice.aiproxy.preview.hint')" />
    <a-form-model layout="inline" class="mb-3">
      <a-form-model-item>
        <a-button type="primary" :loading="loading" @click="runPreview">{{ $t('aice.aiproxy.preview.run') }}</a-button>
      </a-form-model-item>
    </a-form-model>
    <a-alert v-if="errorMessage" type="error" show-icon :message="errorMessage" class="mb-3" />
    <template v-if="result">
      <a-descriptions :column="2" size="small" bordered>
        <a-descriptions-item :label="$t('aice.aiproxy.effective_status.title')">
          <a-tag v-if="statusMeta" :color="statusMeta.color">{{ $t(statusMeta.labelKey) }}</a-tag>
          <span v-else>-</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.effective_status.reasons')">
          <template v-if="(result.effective_reasons || []).length">
            <a-tag v-for="reason in result.effective_reasons" :key="reason" color="orange" class="mb-1">{{ reasonLabel(reason) }}</a-tag>
          </template>
          <span v-else>-</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.route_strategy')">
          {{ $t('aice.aiproxy.strategy.type.' + strategyType) }}
          <span v-if="strategyType === 'decision' && result.strategy && result.strategy.model_id">: {{ decisionModelLabel }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.preview.selected_target')">
          <span v-if="selectedTarget" :title="selectedTarget.target_id">{{ targetLabel(selectedTarget) }}</span>
          <span v-else>-</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.preview.decision_model')">
          {{ result.decision_model || '-' }}
        </a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.preview.decision_reason')">
          {{ result.decision_reason || '-' }}
        </a-descriptions-item>
        <a-descriptions-item :label="$t('aice.aiproxy.preview.decision_fallback')" :span="2">
          {{ result.decision_fallback || '-' }}
        </a-descriptions-item>
      </a-descriptions>

      <a-divider orientation="left">{{ $t('aice.aiproxy.preview.targets') }}</a-divider>
      <div v-if="(result.targets || []).length" class="preview-list">
        <div
          v-for="target in result.targets"
          :key="target.target_id"
          class="preview-row"
          :title="target.target_id"
          :class="{ 'is-selected': selectedTarget && selectedTarget.target_id === target.target_id }">
          <a-tag v-if="selectedTarget && selectedTarget.target_id === target.target_id" color="green">{{ $t('aice.aiproxy.preview.selected') }}</a-tag>
          <span class="mr-3"><strong>{{ targetLabel(target) }}</strong></span>
          <span class="mr-3">{{ $t('aice.aiproxy.target_priority') }}: {{ target.priority }}</span>
          <span class="text-color-help">{{ $t('aice.aiproxy.target_weight') }}: {{ target.weight }}</span>
        </div>
      </div>
      <div v-else class="text-color-help mb-2">{{ $t('common.notData') }}</div>

      <a-divider orientation="left">{{ $t('aice.aiproxy.preview.credentials') }}</a-divider>
      <p class="text-color-help">{{ $t('aice.aiproxy.preview.credentials_hint') }}</p>
      <div v-if="(result.credentials || []).length" class="preview-list">
        <div v-for="cred in result.credentials" :key="cred.credential_id" class="preview-row" :title="cred.credential_id">
          <span class="mr-3"><strong>{{ cred.name || cred.credential_id }}</strong></span>
          <span class="mr-3">{{ $t('aice.aiproxy.credential_priority') }}: {{ cred.priority || 100 }}</span>
          <span class="mr-3">{{ $t('aice.aiproxy.credential_weight') }}: {{ cred.weight }}</span>
          <a-tag :color="cred.health_status === 'active' ? 'green' : 'orange'">{{ cred.health_status || '-' }}</a-tag>
        </div>
      </div>
      <div v-else class="text-color-help mb-2">{{ $t('common.notData') }}</div>

      <template v-if="(result.skipped_targets || []).length">
        <a-divider orientation="left">{{ $t('aice.aiproxy.preview.skipped_targets') }}</a-divider>
        <div class="preview-list">
          <div v-for="item in result.skipped_targets" :key="item.target_id + item.reason" class="preview-row" :title="item.target_id">
            <span class="mr-3">{{ skippedTargetLabel(item) }}</span>
            <a-tag color="red">{{ reasonLabel(item.reason) }}</a-tag>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

<script>
import { Manager } from '@/utils/manager'
import {
  effectiveStatusMeta,
  extractAiproxyError,
  parseJsonSafe,
  strategyTypeOf,
  unwrapAiproxyActionData,
} from '@Ai/utils/aiproxyFormat'
import { buildPreviewPayload } from '@Ai/utils/aiproxyRoutingStrategy'
import { fetchAiModelBriefMap, formatAiModelBriefLabel } from '@Ai/utils/aiModelNames'

export default {
  name: 'AiRoutingPreview',
  props: {
    resId: { type: String, default: '' },
    data: { type: Object, required: true },
  },
  data () {
    return {
      loading: false,
      errorMessage: '',
      result: null,
      decisionModelMap: {},
      targetModelMap: {},
      form: {},
    }
  },
  computed: {
    statusMeta () {
      return this.result ? effectiveStatusMeta(this.result.effective_status) : null
    },
    strategyType () {
      return strategyTypeOf({ strategy: this.result?.strategy || {} })
    },
    selectedTarget () {
      return this.result?.selected_target || null
    },
    decisionModelLabel () {
      const id = this.result?.strategy?.model_id
      if (!id) return '-'
      return formatAiModelBriefLabel(this.decisionModelMap[id], id)
    },
  },
  created () {
    this.runPreview()
  },
  methods: {
    reasonLabel (reason) {
      const key = `aice.aiproxy.effective_reason.${reason}`
      return this.$te(key) ? this.$t(key) : reason
    },
    targetLabel (target) {
      if (!target) return '-'
      const meta = this.targetModelMap[target.target_id]
      if (meta) return formatAiModelBriefLabel(meta, target.model_key || target.model_id)
      return target.model_key || target.model_id || '-'
    },
    skippedTargetLabel (item) {
      if (!item) return '-'
      const target = (this.result?.targets || []).find(row => row.target_id === item.target_id)
      if (target) return this.targetLabel(target)
      const meta = this.targetModelMap[item.target_id]
      if (meta) return formatAiModelBriefLabel(meta, meta.id || item.target_id)
      const id = String(item.target_id || '')
      return id ? id.slice(0, 8) : '-'
    },
    async loadTargetModels (result) {
      const routingModels = Array.isArray(this.data?.routing_models) ? this.data.routing_models : []
      const modelIdByTargetId = {}
      routingModels.forEach(row => {
        if (row && row.id && row.ai_model_id) modelIdByTargetId[row.id] = row.ai_model_id
      })
      const targetIdByModel = []
      const addTarget = (target) => {
        if (!target || !target.target_id || !target.model_id) return
        targetIdByModel.push({ targetId: target.target_id, modelId: target.model_id })
      }
      ;(result?.targets || []).forEach(addTarget)
      addTarget(result?.selected_target)
      ;(result?.skipped_targets || []).forEach(item => {
        const modelId = modelIdByTargetId[item.target_id]
        if (item.target_id && modelId) {
          targetIdByModel.push({ targetId: item.target_id, modelId })
        }
      })
      const modelIds = [...new Set(targetIdByModel.map(item => item.modelId).filter(Boolean))]
      if (!modelIds.length) {
        this.targetModelMap = {}
        return
      }
      const map = await fetchAiModelBriefMap(modelIds, { vm: this })
      if (this._isDestroyed) return
      const targetMap = {}
      targetIdByModel.forEach(item => {
        const meta = map[item.modelId]
        if (meta) targetMap[item.targetId] = meta
      })
      this.targetModelMap = targetMap
    },
    async runPreview () {
      if (!this.resId) return
      this.loading = true
      this.errorMessage = ''
      try {
        const res = await new Manager('ai_routings').performAction({
          id: this.resId,
          action: 'preview',
          data: buildPreviewPayload(this.form),
        })
        const payload = unwrapAiproxyActionData(res, 'ai_routing')
        this.result = parseJsonSafe(payload) || payload || null
        const decisionModelId = this.result?.strategy?.model_id
        if (decisionModelId) {
          const map = await fetchAiModelBriefMap([decisionModelId], { vm: this })
          if (!this._isDestroyed) this.decisionModelMap = { ...this.decisionModelMap, ...map }
        }
        await this.loadTargetModels(this.result)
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
.preview-list {
  max-height: 220px;
  overflow-y: auto;
}
.preview-row {
  padding: 6px 8px;
  border-bottom: 1px solid #f0f0f0;
  font-size: 13px;
  &.is-selected {
    background-color: #f6ffed;
  }
}
</style>
