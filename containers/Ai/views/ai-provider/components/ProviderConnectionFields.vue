<template>
  <div>
    <a-form-model-item v-if="!isEdit" :label="$t('aice.aiproxy.provider_type')">
      <a-radio-group v-model="form.provider_type" :options="providerTypeOptions" />
    </a-form-model-item>
    <a-form-model-item v-if="!isEdit" :label="$t('common.name')" prop="generate_name">
      <a-input v-model="form.generate_name" />
    </a-form-model-item>
    <a-form-model-item v-else :label="$t('common.name')">
      <span>{{ form.name }}</span>
    </a-form-model-item>
    <template v-if="isBuiltin">
      <a-form-model-item :label="$t('aice.aiproxy.provider_key')" prop="provider_key">
        <aiproxy-provider-key-auto-complete
          v-if="!isEdit"
          v-model="form.provider_key"
          :placeholder="$t('common.tips.input', [$t('aice.aiproxy.provider_key')])" />
        <aiproxy-provider-label
          v-else
          :provider-key="form.provider_key"
          :label="form.provider_key"
          :icon-size="18" />
      </a-form-model-item>
      <template v-if="showBuiltinConfig">
        <a-form-model-item v-if="showApiMode" :label="$t('aice.aiproxy.api_mode')">
          <a-select v-model="form.api_mode" :options="apiModeOptions" />
        </a-form-model-item>
        <a-form-model-item v-if="showMoonshotRegion" :label="$t('aice.aiproxy.moonshot_region')">
          <a-radio-group v-model="form.moonshot_region" :options="moonshotRegionOptions" />
        </a-form-model-item>
        <a-form-model-item v-if="showMoonshotRegion" :label="$t('aice.aiproxy.api_url')">
          <a-input :value="form.base_url" readonly />
        </a-form-model-item>
        <a-form-model-item v-if="showBaseUrl" :label="$t('aice.aiproxy.api_url')" prop="base_url">
          <a-input v-model="form.base_url" />
        </a-form-model-item>
      </template>
    </template>
    <template v-else>
      <a-form-model-item v-if="isEdit" :label="$t('aice.aiproxy.provider_key')">
        <aiproxy-provider-label
          :provider-key="customProviderKey"
          :label="$t('aice.aiproxy.provider_type.custom')"
          :icon-size="18" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.openai_base_url')">
        <a-input v-model="form.openai_base_url" placeholder="https://api.example.com/v1" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.anthropic_base_url')">
        <a-input v-model="form.anthropic_base_url" placeholder="https://api.example.com/anthropic" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.gemini_base_url')">
        <a-input v-model="form.gemini_base_url" placeholder="https://api.example.com/v1beta" />
      </a-form-model-item>
      <div class="text-color-help mb-3">{{ $t('aice.aiproxy.custom_protocol_url_hint') }}</div>
    </template>
  </div>
</template>

<script>
import AiproxyProviderKeyAutoComplete from '@Ai/components/AiproxyProviderKeyAutoComplete'
import AiproxyProviderLabel from '@Ai/components/AiproxyProviderLabel'
import { getApiModeOptions } from '@Ai/utils/aiproxyProviderApiMode'
import {
  CUSTOM_PROVIDER_KEY,
  PROVIDER_TYPE_CUSTOM,
  getProviderTypeOptions,
  isCustomProviderKey,
} from '@Ai/utils/aiproxyProviderTypes'
import {
  MOONSHOT_REGION_CN,
  getMoonshotBaseURL,
  getMoonshotRegionOptions,
  isMoonshotProviderKey,
} from '@Ai/utils/aiproxyMoonshotRegion'
import { getDefaultPublicBaseURL } from '@Ai/utils/aiproxyProviderDefaults'
import {
  showApiModeForForm,
  showBaseUrlForForm,
  showBuiltinProviderConfig,
  showMoonshotRegionForForm,
} from '@Ai/utils/aiproxyProviderCreate'

export default {
  name: 'AiProviderConnectionFields',
  components: { AiproxyProviderKeyAutoComplete, AiproxyProviderLabel },
  props: {
    form: {
      type: Object,
      required: true,
    },
    isEdit: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    providerTypeOptions () {
      return getProviderTypeOptions(this)
    },
    apiModeOptions () {
      return getApiModeOptions(this)
    },
    moonshotRegionOptions () {
      return getMoonshotRegionOptions(this)
    },
    customProviderKey () {
      return CUSTOM_PROVIDER_KEY
    },
    isBuiltin () {
      return this.form.provider_type !== PROVIDER_TYPE_CUSTOM
    },
    showBuiltinConfig () {
      return showBuiltinProviderConfig(this.form)
    },
    showApiMode () {
      return showApiModeForForm(this.form)
    },
    showBaseUrl () {
      return showBaseUrlForForm(this.form)
    },
    showMoonshotRegion () {
      return showMoonshotRegionForForm(this.form)
    },
  },
  watch: {
    'form.provider_key' (key) {
      if (this.isEdit) return
      if (this.isBuiltin) {
        if (isMoonshotProviderKey(key)) {
          this.form.moonshot_region = MOONSHOT_REGION_CN
          this.form.base_url = getMoonshotBaseURL(MOONSHOT_REGION_CN)
        } else {
          this.form.moonshot_region = MOONSHOT_REGION_CN
          this.form.base_url = getDefaultPublicBaseURL(key)
        }
      }
    },
    'form.moonshot_region' (region) {
      if (!this.showMoonshotRegion) return
      this.form.base_url = getMoonshotBaseURL(region)
    },
    'form.provider_type' (type) {
      if (this.isEdit) return
      if (type === PROVIDER_TYPE_CUSTOM) {
        this.form.provider_key = CUSTOM_PROVIDER_KEY
        return
      }
      if (isCustomProviderKey(this.form.provider_key)) {
        this.form.provider_key = ''
      }
    },
  },
}
</script>
