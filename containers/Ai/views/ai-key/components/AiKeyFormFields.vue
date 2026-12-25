<template>
  <div>
    <a-form-model-item v-if="!isEdit" :label="$t('common.name')" prop="generate_name">
      <a-input v-model="form.generate_name" />
    </a-form-model-item>
    <a-form-model-item v-if="!fixedProviderId" :label="$t('aice.aiproxy.ai_provider_id')" prop="ai_provider_id">
      <base-select
        v-model="form.ai_provider_id"
        resource="ai_providers"
        :params="aiproxySelectParams('ai_providers')"
        filterable
        version="v2" />
    </a-form-model-item>
    <a-form-model-item :label="$t('aice.aiproxy.secret')" prop="secret">
      <a-input-password
        v-model="form.secret"
        :placeholder="isEdit ? $t('aice.aiproxy.leave_blank_to_keep') : ''" />
    </a-form-model-item>

    <a-divider orientation="left">{{ $t('aice.aiproxy.key_scheduling.title') }}</a-divider>
    <p class="text-color-help mb-3">{{ $t('aice.aiproxy.key_scheduling.hint') }}</p>
    <a-form-model-item
      :label="$t('aice.aiproxy.credential_priority')"
      prop="priority"
      :extra="$t('aice.aiproxy.credential_priority_hint')">
      <a-input-number
        v-model="form.priority"
        :min="1"
        :max="1000"
        :precision="0"
        :step="1"
        :placeholder="$t('aice.aiproxy.credential_priority_placeholder')"
        style="width: 100%" />
    </a-form-model-item>
    <a-form-model-item
      :label="$t('aice.aiproxy.credential_weight')"
      prop="weight"
      :extra="$t('aice.aiproxy.credential_weight_hint')">
      <a-input-number
        v-model="form.weight"
        :min="1"
        :max="100"
        :precision="0"
        :step="1"
        :placeholder="$t('aice.aiproxy.credential_weight_placeholder')"
        style="width: 100%" />
    </a-form-model-item>

    <a-divider orientation="left">{{ $t('aice.aiproxy.model_restrictions') }}</a-divider>
    <a-form-model-item :label="$t('aice.aiproxy.allowed_model_keys')">
      <a-select
        v-model="form.allowed_model_keys"
        mode="tags"
        allow-clear
        :options="modelKeyOptions"
        :placeholder="$t('common.tips.select', [$t('aice.aiproxy.model_key')])"
        :token-separators="[',']" />
    </a-form-model-item>
    <a-form-model-item :label="$t('aice.aiproxy.blocked_model_keys')">
      <a-select
        v-model="form.blocked_model_keys"
        mode="tags"
        allow-clear
        :options="modelKeyOptions"
        :placeholder="$t('common.tips.select', [$t('aice.aiproxy.model_key')])"
        :token-separators="[',']" />
    </a-form-model-item>
  </div>
</template>

<script>
import { getAiproxySelectParams } from '@Ai/constants/aiproxyResources'
import { fetchProviderModelKeyOptions } from '@Ai/utils/aiModelNames'

export default {
  name: 'AiKeyFormFields',
  props: {
    form: {
      type: Object,
      required: true,
    },
    isEdit: {
      type: Boolean,
      default: false,
    },
    fixedProviderId: {
      type: String,
      default: '',
    },
  },
  data () {
    return {
      modelKeyOptions: [],
    }
  },
  computed: {
    effectiveProviderId () {
      return this.fixedProviderId || this.form.ai_provider_id || ''
    },
  },
  watch: {
    effectiveProviderId () {
      this.loadModelKeyOptions()
    },
  },
  created () {
    this.loadModelKeyOptions()
  },
  methods: {
    aiproxySelectParams (resource, extra) {
      return getAiproxySelectParams(this, resource, extra)
    },
    async loadModelKeyOptions () {
      const providerId = this.effectiveProviderId
      if (!providerId) {
        this.modelKeyOptions = []
        return
      }
      this.modelKeyOptions = await fetchProviderModelKeyOptions(providerId, { vm: this })
    },
  },
}
</script>
