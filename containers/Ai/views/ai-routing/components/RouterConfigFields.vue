<template>
  <div>
    <a-form-model-item :label="$t('aice.aiproxy.router_enabled')">
      <a-switch :checked="value.router_enabled" @change="onEnabledChange" />
      <div class="text-color-help">{{ $t('aice.aiproxy.router_enabled_tip') }}</div>
    </a-form-model-item>
    <template v-if="value.router_enabled">
      <a-form-model-item :label="$t('aice.aiproxy.router_backend')">
        <a-select
          :value="value.router_backend"
          :options="backendOptions"
          style="width: 100%"
          @change="v => patch({ router_backend: v })" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.router_preference')">
        <a-select
          :value="value.router_preference || 'balanced'"
          :options="preferenceOptions"
          style="width: 100%"
          @change="v => patch({ router_preference: v })" />
        <div class="text-color-help">{{ $t('aice.aiproxy.router_preference_tip') }}</div>
      </a-form-model-item>
      <template v-if="isBoundBackend">
        <a-form-model-item :label="$t('aice.aiproxy.router_ai_provider_id')">
          <base-select
            :value="value.router_ai_provider_id"
            resource="ai_providers"
            :params="providerParams"
            filterable
            version="v2"
            @change="onProviderChange" />
        </a-form-model-item>
        <a-form-model-item :label="$t('aice.aiproxy.router_ai_model_id')">
          <base-select
            :key="`decision-model-${value.router_ai_provider_id || 'none'}`"
            :value="value.router_ai_model_id"
            resource="ai_models"
            :params="modelParams"
            filterable
            version="v2"
            need-params
            :disabled="!value.router_ai_provider_id"
            :select-props="{ placeholder: modelPlaceholder }"
            @change="v => patch({ router_ai_model_id: v || '' })" />
        </a-form-model-item>
      </template>
      <template v-else>
        <a-form-model-item :label="$t('aice.aiproxy.router_url')">
          <a-input
            :value="value.router_url"
            :placeholder="routerUrlPlaceholder"
            @change="e => patch({ router_url: e.target.value })" />
        </a-form-model-item>
        <a-form-model-item v-if="showRoutePath" :label="$t('aice.aiproxy.router_route_path')">
          <a-input
            :value="value.router_route_path"
            placeholder="/v1/route"
            @change="e => patch({ router_route_path: e.target.value })" />
        </a-form-model-item>
      </template>
      <a-form-model-item :label="$t('aice.aiproxy.router_timeout_seconds')">
        <a-input-number
          :value="value.router_timeout_seconds"
          :min="1"
          :max="60"
          @change="v => patch({ router_timeout_seconds: v || 3 })" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.router_fallback_policy')">
        <a-select
          :value="value.router_fallback_policy"
          :options="fallbackOptions"
          style="width: 100%"
          @change="v => patch({ router_fallback_policy: v })" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.router_on_unmatched')">
        <a-switch
          :checked="value.router_on_unmatched"
          @change="v => patch({ router_on_unmatched: !!v })" />
        <div class="text-color-help">{{ $t('aice.aiproxy.router_on_unmatched_tip') }}</div>
      </a-form-model-item>
    </template>
  </div>
</template>

<script>
import { getAiproxySelectParams } from '@Ai/constants/aiproxyResources'

const DEFAULT_BACKEND = 'systemone'

export function defaultRouterForm () {
  return {
    router_enabled: false,
    router_backend: DEFAULT_BACKEND,
    router_ai_provider_id: '',
    router_ai_model_id: '',
    router_url: '',
    router_route_path: '/v1/route',
    router_timeout_seconds: 3,
    router_fallback_policy: 'priority',
    router_preference: 'balanced',
    router_on_unmatched: false,
  }
}

export function routerFormFromData (data = {}) {
  const base = defaultRouterForm()
  return {
    ...base,
    router_enabled: !!data.router_enabled,
    router_backend: data.router_backend || DEFAULT_BACKEND,
    router_ai_provider_id: data.router_ai_provider_id || '',
    router_ai_model_id: data.router_ai_model_id || '',
    router_url: data.router_url || '',
    router_route_path: data.router_route_path || '/v1/route',
    router_timeout_seconds: data.router_timeout_seconds || 3,
    router_fallback_policy: data.router_fallback_policy || 'priority',
    router_preference: data.router_preference || 'balanced',
    router_on_unmatched: !!data.router_on_unmatched,
  }
}

export function buildRouterPayload (form = {}) {
  if (!form.router_enabled) {
    return {
      router_enabled: false,
    }
  }
  const backend = form.router_backend || DEFAULT_BACKEND
  const payload = {
    router_enabled: true,
    router_backend: backend,
    router_timeout_seconds: form.router_timeout_seconds || 3,
    router_fallback_policy: form.router_fallback_policy || 'priority',
    router_preference: form.router_preference || 'balanced',
    router_on_unmatched: !!form.router_on_unmatched,
  }
  if (backend === 'http') {
    payload.router_url = form.router_url || undefined
    payload.router_route_path = form.router_route_path || '/v1/route'
    payload.router_ai_provider_id = ''
    payload.router_ai_model_id = ''
  } else {
    payload.router_ai_provider_id = form.router_ai_provider_id || undefined
    payload.router_ai_model_id = form.router_ai_model_id || undefined
    // Clear legacy http router_url when switching to bound backends.
    payload.router_url = ''
    payload.router_route_path = ''
  }
  return payload
}

export default {
  name: 'RouterConfigFields',
  props: {
    value: {
      type: Object,
      required: true,
    },
  },
  computed: {
    backendOptions () {
      return [
        { value: 'systemone', label: this.$t('aice.aiproxy.router_backend.systemone') },
        { value: 'decisions', label: this.$t('aice.aiproxy.router_backend.decisions') },
        { value: 'chat', label: this.$t('aice.aiproxy.router_backend.chat') },
        { value: 'http', label: this.$t('aice.aiproxy.router_backend.http') },
      ]
    },
    fallbackOptions () {
      return [
        { value: 'priority', label: this.$t('aice.aiproxy.router_fallback_policy.priority') },
        { value: 'fail_closed', label: this.$t('aice.aiproxy.router_fallback_policy.fail_closed') },
      ]
    },
    preferenceOptions () {
      return [
        { value: 'balanced', label: this.$t('aice.aiproxy.router_preference.balanced') },
        { value: 'capability', label: this.$t('aice.aiproxy.router_preference.capability') },
        { value: 'cost', label: this.$t('aice.aiproxy.router_preference.cost') },
      ]
    },
    isBoundBackend () {
      const backend = this.value.router_backend || DEFAULT_BACKEND
      return backend === 'systemone' || backend === 'chat'
    },
    showRoutePath () {
      return (this.value.router_backend || DEFAULT_BACKEND) === 'http'
    },
    routerUrlPlaceholder () {
      if ((this.value.router_backend || DEFAULT_BACKEND) === 'decisions') {
        return 'http://192.168.123.111:8090/v1/decisions'
      }
      return this.$t('aice.aiproxy.router_url_placeholder')
    },
    providerParams () {
      return getAiproxySelectParams(this, 'ai_providers')
    },
    modelParams () {
      if (!this.value.router_ai_provider_id) {
        return null
      }
      return getAiproxySelectParams(this, 'ai_models', {
        ai_provider_id: this.value.router_ai_provider_id,
      })
    },
    modelPlaceholder () {
      return this.value.router_ai_provider_id
        ? this.$t('aice.aiproxy.routing_binding_model_placeholder')
        : this.$t('aice.aiproxy.routing_binding_model_placeholder_select_provider')
    },
  },
  methods: {
    patch (partial) {
      this.$emit('input', { ...this.value, ...partial })
    },
    onEnabledChange (checked) {
      const next = { router_enabled: !!checked }
      if (checked && !(this.value.router_backend || '').trim()) {
        next.router_backend = DEFAULT_BACKEND
      }
      this.patch(next)
      this.$emit('enabled-change', !!checked)
    },
    onProviderChange (id) {
      this.patch({
        router_ai_provider_id: id || '',
        router_ai_model_id: '',
      })
    },
  },
}
</script>
